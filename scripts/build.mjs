import solc from 'solc';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
const sources = Object.fromEntries(['Ticket','Queue','Relay'].map(name => [
  name + '.sol', {content:readFileSync('contracts/'+name+'.sol','utf8')}
]));
const settings = {optimizer:{enabled:true,runs:200},evmVersion:'paris',
  outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}};
const result = JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources,settings})));
for (const issue of result.errors ?? []) console.error(issue.formattedMessage);
if (result.errors?.some(issue => issue.severity === 'error')) process.exit(1);
const artifacts = {};
for (const file of Object.values(result.contracts)) {
  for (const [name, contract] of Object.entries(file)) {
    if (contract.evm.bytecode.object) artifacts[name] = {abi:contract.abi,bytecode:'0x'+contract.evm.bytecode.object};
  }
}
mkdirSync('build',{recursive:true});
writeFileSync('build/artifacts.json',JSON.stringify(artifacts));
console.log('Compiled '+Object.keys(artifacts).join(', '));
