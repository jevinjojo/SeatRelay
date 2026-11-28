import {BrowserProvider,ContractFactory,Contract,parseEther} from '/vendor/ethers.js';
const chains = {
  84532:['Base Sepolia','https://sepolia.base.org','ETH'],
  11155111:['Ethereum Sepolia','https://ethereum-sepolia-rpc.publicnode.com','ETH'],
  5318007:['Reactive Lasna','https://lasna-rpc.rnk.dev','lREACT']
};
const proxy = '0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4';
const system = '0x8888888888888888888888888888888888888888';
const artifacts = await (await fetch('/artifacts.json')).json();
const log = document.querySelector('#log'), run=document.querySelector('#run'), save=document.querySelector('#save');
async function signerFor(chain,account) {
  const chainId='0x'+chain.toString(16);
  try { await ethereum.request({method:'wallet_switchEthereumChain',params:[{chainId}]}); }
  catch(e) {
    if(e.code!==4902) throw e;
    const [chainName,rpc,symbol]=chains[chain];
    await ethereum.request({method:'wallet_addEthereumChain',params:[{chainId,chainName,rpcUrls:[rpc],nativeCurrency:{name:symbol,symbol,decimals:18}}]});
    await ethereum.request({method:'wallet_switchEthereumChain',params:[{chainId}]});
  }
  const provider=new BrowserProvider(ethereum);
  if ((await provider.getNetwork()).chainId!==BigInt(chain)) throw Error('Wrong network');
  return provider.getSigner(account);
}
run.onclick=async()=>{
  run.disabled=true;
  try {
    const [account]=await ethereum.request({method:'eth_requestAccounts'});
    const key='seatrelay-v2-'+account.toLowerCase();
    const state=JSON.parse(localStorage.getItem(key) || '{}');
    const persist=()=>localStorage.setItem(key,JSON.stringify(state));
    async function step(name,chain,send) {
      if(state[name]) return;
      log.textContent+='\n'+name+' on '+chains[chain][0];
      const signer=await signerFor(chain,account);
      const pending=name+'Tx';
      if(!state[pending]) {
        const tx=await send(signer);
        state[pending]=tx.hash;
        persist();
      }
      const receipt=await signer.provider.waitForTransaction(state[pending]);
      if(receipt.status!==1) {
        delete state[pending]; persist(); throw Error('Transaction reverted. Review balances before retrying.');
      }
      state[name]=receipt.contractAddress || true;
      persist();
    }
    const deploy=(name,args)=>async signer=>(await new ContractFactory(artifacts[name].abi,artifacts[name].bytecode,signer).deploy(...args)).deploymentTransaction();
    await step('ticket',84532,deploy('Ticket',[]));
    await step('queue',11155111,deploy('Queue',[proxy]));
    await step('relay',5318007,deploy('Relay',[state.ticket,state.queue]));
    await step('bound',11155111,s=>new Contract(state.queue,artifacts.Queue.abi,s).bind(state.relay));
    const fund=(service,target,amount)=>s=>new Contract(service,['function depositTo(address) payable'],s).depositTo(target,{value:parseEther(amount)});
    await step('relayReserve',5318007,fund(system,state.relay,'0.25'));
    await step('queueReserve',11155111,fund(proxy,state.queue,'0.002'));
    log.textContent+='\nReady. Download deployment.json and place it beside package.json. Open / to use the dashboard.';
    save.hidden=false;
    save.onclick=()=>{
      const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
      const a=document.createElement('a'); a.href=url; a.download='deployment.json'; a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
  } catch(e) {log.textContent+='\n'+(e.shortMessage || e.message);}
  finally {run.disabled=false;}
};
