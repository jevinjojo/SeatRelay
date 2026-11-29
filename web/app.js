const $ = id => document.getElementById(id);
const zero = "0x" + "0".repeat(40);
const networks = {
  ticket: { id: 84532, name: "Base Sepolia", rpc: "https://sepolia.base.org", scan: "https://sepolia.basescan.org" },
  queue: { id: 11155111, name: "Ethereum Sepolia", rpc: "https://ethereum-sepolia-rpc.publicnode.com", scan: "https://sepolia.etherscan.io" }
};

let mode = "preview", step = 0, timer, poll, session = 0, reading = false;
let sdk, config, artifacts, contracts, account = "", busy = false;
const previewLog = [], liveLog = [];
function trailKey() {
  return "seatrelay:activity:" + config.ticket + ":" + config.queue;
}
function restoreTrail() {
  try {
    const saved = JSON.parse(localStorage.getItem(trailKey()) || "[]");
    for (const entry of saved.slice(0, 25)) {
      if (typeof entry.message !== "string" || typeof entry.link !== "string") continue;
      const url = new URL(entry.link);
      if (["https://sepolia.basescan.org", "https://sepolia.etherscan.io", "https://lasna.reactscan.net"].includes(url.origin)) liveLog.push(entry);
    }
  } catch { /* Storage can be unavailable in a private browsing session. */ }
}
function storeTrail() {
  try { localStorage.setItem(trailKey(), JSON.stringify(liveLog.slice(0, 25))); }
  catch { /* The current tab still shows its receipts. */ }
}
const shorten = value => value.slice(0, 6) + "…" + value.slice(-4);
const status = message => { $("status").textContent = message; };

function row(label, value) {
  const item = document.createElement("div");
  item.className = "queue-row";
  const name = document.createElement("b"), detail = document.createElement("small");
  name.textContent = label; detail.textContent = value; item.append(name, detail);
  return item;
}
function drawActivity() {
  const entries = mode === "preview" ? previewLog : liveLog;
  const nodes = entries.map(({ message, link }) => {
    const li = document.createElement("li");
    li.textContent = message;
    if (link) {
      const anchor = document.createElement("a");
      anchor.textContent = " View receipt"; anchor.href = link; anchor.target = "_blank"; anchor.rel = "noopener";
      li.append(anchor);
    }
    return li;
  });
  if (!nodes.length) {
    const li = document.createElement("li");
    li.textContent = mode === "preview" ? "Alex holds seat 01. Sam and Noor are waiting." : "No transaction receipts saved for this deployment in this browser.";
    nodes.push(li);
  }
  $("activity").replaceChildren(...nodes);
}
function walkthrough() {
  $("holder").textContent = ["Alex", "Open seat", "Sam"][step];
  $("holder-note").textContent = ["Current ticket holder", "Handoff in progress", "Promoted from the waitlist"][step];
  document.querySelector(".avatar").textContent = ["A", "–", "S"][step];
  $("queue").replaceChildren(...(step === 2 ? ["Noor"] : ["Sam", "Noor"]).map((name, i) => row(name, i ? "Second in line" : "Next in line")));
  $("run").disabled = step !== 0;
  drawActivity();
}
$("run").onclick = () => {
  step = 1; previewLog.push({ message: "Base Sepolia · Alex returned seat 01 (simulated)." }); walkthrough();
  timer = setTimeout(() => {
    step = 2;
    previewLog.push({ message: "Lasna · The reactive contract requested a callback (simulated)." }, { message: "Ethereum Sepolia · Sam was admitted to seat 01 (simulated)." });
    walkthrough();
  }, 800);
};
$("reset").onclick = () => { clearTimeout(timer); step = 0; previewLog.length = 0; walkthrough(); };

async function json(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error("Live deployment unavailable. Deploy the contracts, then refresh this view.");
  return response.json();
}
async function load() {
  if (contracts) return;
  sdk = await import("/vendor/ethers.js");
  [config, artifacts] = await Promise.all([json("/deployment.json"), json("/artifacts.json")]);
  if (!["queue", "ticket", "relay"].every(key => sdk.isAddress(config[key]) && config[key] !== zero))
    throw new Error("Live deployment unavailable. Deploy the contracts, then refresh this view.");
  const contractFor = (key, artifact) => new sdk.Contract(config[key], artifacts[artifact].abi, new sdk.JsonRpcProvider(networks[key].rpc, networks[key].id));
  contracts = { ticket: contractFor("ticket", "Ticket"), queue: contractFor("queue", "Queue") };
  restoreTrail(); drawActivity();
}
function ticketId() {
  const raw = $("ticket-id").value;
  if (!/^[1-9][0-9]*$/.test(raw)) throw new Error("Enter a ticket number of 1 or higher.");
  return BigInt(raw);
}
async function refreshRoster(limit, current) {
  const rows = [];
  for (let end = limit; end > 1n; end -= 12n) {
    if (session !== current) return;
    const batch = [];
    for (let id = end - 1n; id > 0n && id >= end - 12n; id--) {
      batch.push(Promise.all([contracts.ticket.holder(id), contracts.queue.admitted(id)])
        .then(([owner, admitted]) => {
          const wallet = admitted !== zero ? admitted : owner;
          if (wallet === zero) return null;
          const state = admitted !== zero ? "Admitted from waitlist" : "Ticket held";
          const entry = row("Ticket #" + id, state + " · " + shorten(wallet));
          entry.title = wallet;
          return entry;
        }));
    }
    rows.push(...(await Promise.all(batch)).filter(Boolean));
  }
  if (session !== current) return;
  $("roster").replaceChildren(...rows);
  if (!rows.length) $("roster").textContent = "No seats currently held.";
}
async function refresh() {
  if (mode !== "live" || reading) return;
  const current = session;
  reading = true;
  const button = $("refresh");
  button.disabled = true;
  button.textContent = "Checking…";
  try {
    await load();
    const id = ticketId(), q = contracts.queue;
    void loadMyTickets();
    const [count, open, next, admission, owner, nextId] = await Promise.all([
      q.waiting(), q.available(), q.first(), q.admitted(id), contracts.ticket.holder(id), contracts.ticket.nextId()
    ]);
    if (session !== current || mode !== "live") return;
    if (String(id) !== $("ticket-id").value) return;
    $("issued-count").textContent = String(nextId - 1n);
    $("queue").replaceChildren(row("People waiting", String(count)), row("Next wallet", next === zero ? "Empty" : shorten(next)), row("Available returns", String(open)), row("Ticket #" + id, admission !== zero ? "Admitted " + shorten(admission) : owner !== zero ? "Held by " + shorten(owner) : "No active holder"));
    $("trail-label").textContent = "LIVE TESTNET";
    $("mode-label").textContent = "Live testnet data · checked " + new Date().toLocaleTimeString();
    controls();
    try { await refreshRoster(nextId, current); }
    catch { if (session === current) $("roster").textContent = "Could not load the roster. Click Refresh to retry."; }
  } catch (err) {
    if (current === session && mode === "live") status(err.shortMessage || err.message);
  } finally {
    reading = false;
    button.disabled = false;
    button.textContent = "Refresh";
  }
}
let ticketRead = 0;
async function loadMyTickets() {
  const request = ++ticketRead, wallet = account;
  const list = $("my-tickets");
  if (!wallet || mode !== "live") {
    list.textContent = "Connect your wallet to see your active tickets.";
    return;
  }
  try {
    await load();
    const limit = await contracts.ticket.nextId();
    const items = [];
    for (let start = 1n; start < limit; start += 25n) {
      if (request !== ticketRead) return;
      const ids = [];
      for (let id = start; id < limit && id < start + 25n; id++) ids.push(id);
      const holders = await Promise.all(ids.map(id => contracts.ticket.holder(id)));
      ids.forEach((id, index) => {
        if (holders[index].toLowerCase() !== wallet.toLowerCase()) return;
        const item = row("Ticket #" + id, "Active");
        const button = document.createElement("button");
        button.textContent = "Return ticket #" + id;
        button.disabled = busy;
        button.onclick = async () => {
          if (busy || account !== wallet) return;
          $("ticket-id").value = String(id);
          try { await send("ticket", "cancel", [id], "Ticket #" + id + " returned"); }
          catch (error) { status(error.shortMessage || error.message); }
        };
        item.append(button); items.push(item);
      });
    }
    if (request !== ticketRead || mode !== "live") return;
    if (items.length) list.replaceChildren(...items);
    else list.textContent = "No active tickets for this wallet.";
  } catch {
    if (request === ticketRead) list.textContent = "Could not read your tickets. Click Refresh to retry.";
  }
}
function walletChanged(accounts) {
  account = accounts[0] || "";
  $("my-tickets").textContent = "Checking your tickets…";
  controls();
  void loadMyTickets();
}
function controls() {
  for (const id of ["issue", "join", "leave"]) $(id).disabled = busy || !contracts || !account;
  for (const button of $("my-tickets").querySelectorAll("button")) button.disabled = busy;
  $("connect").disabled = busy;
  $("connect").textContent = account ? shorten(account) : "Connect wallet";
  $("connect-note").textContent = account ? "Connected wallet · " + shorten(account) : "Connect a wallet to sign testnet actions.";
}
async function changeMode(which) {
  mode = which; session++; clearInterval(poll); clearTimeout(timer); status("");
  const live = mode === "live";
  $("roster-panel").hidden = !live;
  $("preview").setAttribute("aria-pressed", String(!live)); $("live").setAttribute("aria-pressed", String(live));
  $("mode-label").textContent = live ? "Live testnet data" : "Simulated walkthrough";
  $("trail-label").textContent = live ? "LIVE TESTNET" : "WALKTHROUGH";
  $("preview-actions").hidden = live; $("live-actions").hidden = !live; $("queue-actions").hidden = !live;
  if (!live) { if (step === 1) { step = 0; previewLog.length = 0; } walkthrough(); return; }
  $("queue").replaceChildren(row("Waitlist", "Awaiting chain data"));
  controls(); drawActivity(); await refresh();
  if (mode === "live") { clearInterval(poll); poll = setInterval(refresh, 15000); }
}
async function connect() {
  if (!window.ethereum) throw new Error("Open this page in a browser with MetaMask.");
  const accounts = await ethereum.request({ method: "eth_requestAccounts" });
  walletChanged(accounts);
}
async function send(chain, method, args, message) {
  if (busy) return;
  busy = true; controls();
  try {
    const network = networks[chain], chainId = "0x" + network.id.toString(16);
    try { await ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] }); }
    catch (err) {
      if (err.code !== 4902) throw err;
      await ethereum.request({ method: "wallet_addEthereumChain", params: [{chainId, chainName: network.name, nativeCurrency: {name: "Ether",symbol: "ETH",decimals: 18},rpcUrls: [network.rpc],blockExplorerUrls:[network.scan]}] });
      await ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
    }
    const provider = new sdk.BrowserProvider(ethereum);
    if ((await provider.getNetwork()).chainId !== BigInt(network.id)) throw new Error("Select " + network.name + " in your wallet.");
    const contract = contracts[chain].connect(await provider.getSigner());
    status("Review the " + network.name + " transaction in your wallet.");
    const tx = await contract[method](...args);
    const entry = {message: message + " · pending",link: network.scan + "/tx/" + tx.hash};
    liveLog.unshift(entry); storeTrail(); drawActivity(); status("Submitted. Waiting for confirmation…");
    let receipt;
    try { receipt = await tx.wait(); } catch (err) { entry.message = message + " · confirmation unavailable"; throw err; }
    if (method === "issue") {
      const issued = receipt.logs.find(log =>
        log.address.toLowerCase() === config.ticket.toLowerCase() && log.eventName === "Issued"
      );
      if (issued) {
        const id = issued.args.id.toString();
        $("ticket-id").value = id;
        message = "Ticket #" + id + " issued to " + shorten(issued.args.attendee);
      }
    }
    entry.message = message + " · confirmed";
    status(method === "issue" ? entry.message : "Confirmed on " + network.name + ".");
    if (method === "cancel") liveLog.unshift({message: "Follow the origin event through Lasna to its callback.",link: "https://lasna.reactscan.net/search?q=" + tx.hash});
    await Promise.all([refresh(), loadMyTickets()]);
  } finally { busy = false; controls(); storeTrail(); drawActivity(); }
}
function action(id, fn) {
  $(id).onclick = async () => {
    try { await fn(); } catch (err) { status(err.shortMessage || err.message || "Wallet request failed."); }
  };
}
action("connect", connect); action("refresh", refresh);
action("issue", () => {
  const recipient = $("recipient").value.trim();
  if (!sdk.isAddress(recipient) || recipient === zero) throw new Error("Enter a valid attendee wallet address.");
  return send("ticket", "issue", [recipient], "Ticket issued to " + shorten(recipient));
});
action("join", () => send("queue", "join", [], "Joined the waitlist"));
action("leave", () => send("queue", "leave", [], "Left the waitlist"));
$("preview").onclick = () => changeMode("preview"); $("live").onclick = () => changeMode("live");
$("ticket-id").onchange = refresh;
window.ethereum?.on?.("accountsChanged", walletChanged);
walkthrough();

