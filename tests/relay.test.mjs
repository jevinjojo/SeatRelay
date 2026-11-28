import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ganache from 'ganache';
import solc from 'solc';
import {BrowserProvider,ContractFactory,Contract,ZeroAddress,id} from 'ethers';
import '../scripts/build.mjs';

test('cancellation travels through Omni and promotes exactly one eligible waiter', async t=>{
  const evm=ganache.provider({logging:{quiet:true}});
  t.after(()=>evm.disconnect());
  const rpc=new BrowserProvider(evm);
  rpc.pollingInterval=20;
  const [owner,alice,bob]=await Promise.all([0,1,2].map(i=>rpc.getSigner(i)));
  const artifacts=JSON.parse(readFileSync('build/artifacts.json'));
  async function deploy(name,...args) {
    const {abi,bytecode}=artifacts[name];
    const c=await new ContractFactory(abi,bytecode,owner).deploy(...args);
    return c.waitForDeployment();
  }
  const mock=`pragma solidity 0.8.29;
    import "./Relay.sol";
    import "./Queue.sol";
    contract Harness is IOmni {
      address public subscribed;
      function subscribe(uint256 chain,address origin,uint256 topic,uint256,uint256,uint256) external {
        require(chain==84532 && topic==uint256(keccak256("Cancelled(uint256)"))); subscribed=origin;
      }
      function deliver(Relay r,Relay.LogRecord calldata l) external {r.react(l);}
      function requestCallbackV_1_0(Callback calldata c) external {
        require(c.chainId==11155111 && bytes4(c.payload)==Queue.release.selector);
        require(c.gasLimit >= 600000, "Insufficient budget after proxy overhead");
        (,uint256 seat)=abi.decode(c.payload[4:],(address,uint256));
        Queue(c.recipient).release(msg.sender,seat);
      }
    }`;
  const sources={'Harness.sol':{content:mock}};
  for(const n of ['Relay','Queue']) sources[n+'.sol']={content:readFileSync('contracts/'+n+'.sol','utf8')};
  const compiled=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources,settings:{evmVersion:'paris',outputSelection:{'*':{'*':['abi','evm.deployedBytecode.object']}}}})));
  const harness=compiled.contracts['Harness.sol'].Harness;
  const system='0x8888888888888888888888888888888888888888';
  await rpc.send('evm_setAccountCode',[system,'0x'+harness.evm.deployedBytecode.object]);
  const omni=new Contract(system,harness.abi,owner);
  const ticket=await deploy('Ticket'),queue=await deploy('Queue',system);
  const relay=await deploy('Relay',ticket.target,queue.target);
  const mine=async tx=>(await tx).wait();
  await mine(queue.bind(relay.target));
  assert.equal(await omni.subscribed(),ticket.target);
  await mine(queue.connect(alice).join());
  await mine(queue.connect(bob).join());
  await assert.rejects(queue.connect(alice).join.staticCall());
  await mine(queue.connect(alice).leave());
  await mine(queue.connect(alice).join());
  await mine(ticket.issue(owner.address));
  await assert.rejects(ticket.connect(alice).cancel.staticCall(1));
  const receipt=await mine(ticket.cancel(1));
  const log=receipt.logs[0];
  const record=[84532,log.address,log.topics[0],log.topics[1],0,0,'0x',receipt.blockNumber,0,receipt.blockHash,receipt.hash,0];
  await assert.rejects(relay.react.staticCall(record));
  await assert.rejects(queue.release.staticCall(relay.target,1));
  await mine(omni.deliver(relay.target,record));
  await mine(omni.deliver(relay.target,record));
  assert.equal(await queue.admitted(1),bob.address);
  assert.equal(await queue.first(),alice.address);
  assert.equal(await queue.waiting(),1n);
  await mine(queue.connect(alice).leave());
  await mine(ticket.issue(owner.address));
  await mine(ticket.cancel(2));
  record[3]=2;
  await mine(omni.deliver(relay.target,record));
  assert.equal(await queue.available(),1n);
  await mine(queue.connect(alice).join());
  assert.equal(await queue.admitted(2),alice.address);
  assert.equal(await queue.available(),0n);
  assert.equal(await queue.first(),ZeroAddress);
});
