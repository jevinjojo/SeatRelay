import './build.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
const deploy = process.argv.includes('--deploy');
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const files = {'/':'web/index.html','/vendor/ethers.js':'node_modules/ethers/dist/ethers.min.js','/artifacts.json':'build/artifacts.json','/deployment.json':'deployment.json'};
if (deploy) Object.assign(files,{'/setup':'scripts/setup.html','/setup.js':'scripts/setup.js'});
createServer(async(req,res)=>{
  const path = new URL(req.url,'http://localhost').pathname;
  const file = files[path] ?? (/^\/[\w-]+\.(js|css|html)$/.test(path) ? 'web'+path : undefined);
  try {
    if (!file) throw Error();
    const body = await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)],'Cache-Control':'no-store'}).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(4173,'127.0.0.1',()=>console.log('Open http://127.0.0.1:4173/'+(deploy?'setup':'')));
