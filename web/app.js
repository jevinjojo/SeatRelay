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
    const [count, open, next, admission, owner] = await Promise.all([
      q.waiting(), q.available(), q.first(), q.admitted(id), contracts.ticket.holder(id)
    ]);
    if (session !== current || mode !== "live") return;
    $("queue").replaceChildren(row("People waiting", String(count)), row("Next wallet", next === zero ? "Empty" : shorten(next)), row("Available returns", String(open)), row("Ticket #" + id, admission !== zero ? "Admitted " + shorten(admission) : owner !== zero ? "Held by " + shorten(owner) : "No active holder"));
    $("trail-label").textContent = "LIVE TESTNET";
    $("mode-label").textContent = "Live testnet data · checked " + new Date().toLocaleTimeString();
    controls();
  } catch (err) {
    if (current === session && mode === "live") status(err.shortMessage || err.message);
  } finally {
    reading = false;
    button.disabled = false;
    button.textContent = "Refresh";
  }
}
function controls() {
  for (const id of ["issue", "cancel", "join", "leave"]) $(id).disabled = busy || !contracts || !account;
  $("connect").disabled = busy;
  $("connect").textContent = account ? shorten(account) : "Connect wallet";
  $("connect-note").textContent = account ? "Connected wallet · " + shorten(account) : "Connect a wallet to sign testnet actions.";
}
async function changeMode(which) {
  mode = which; session++; clearInterval(poll); clearTimeout(timer); status("");
  const live = mode === "live";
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
  account = accounts[0] || ""; controls();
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
    try { await tx.wait(); } catch (err) { entry.message = message + " · confirmation unavailable"; throw err; }
    entry.message = message + " · confirmed";
    status("Confirmed on " + network.name + ".");
    if (method === "cancel") liveLog.unshift({message: "Follow the origin event through Lasna to its callback.",link: "https://lasna.reactscan.net/search?q=" + tx.hash});
    await refresh();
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
action("cancel", () => send("ticket", "cancel", [ticketId()], "Ticket #" + ticketId() + " returned"));
action("join", () => send("queue", "join", [], "Joined the waitlist"));
action("leave", () => send("queue", "leave", [], "Left the waitlist"));
$("preview").onclick = () => changeMode("preview"); $("live").onclick = () => changeMode("live");
$("ticket-id").onchange = refresh;
window.ethereum?.on?.("accountsChanged", accounts => { account = accounts[0] || ""; controls(); });
walkthrough();

