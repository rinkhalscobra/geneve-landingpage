import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {Readable} from 'node:stream';
execFileSync(process.execPath,['scripts/build-worker.mjs'],{cwd:new URL('.',import.meta.url),stdio:'inherit',windowsHide:true});
const source=await readFile(new URL('./dist/server/index.js',import.meta.url),'utf8');
const {default:worker}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const env={GENEVCRM_AFFILIATE_API_KEY:process.env.GENEVCRM_AFFILIATE_API_KEY};
const server=http.createServer(async(req,res)=>{
 try{
  const options={method:req.method,headers:req.headers};
  if(!['GET','HEAD'].includes(req.method)){options.body=Readable.toWeb(req);options.duplex='half';}
  const response=await worker.fetch(new Request(`http://${req.headers.host}${req.url}`,options),env,{});
  res.writeHead(response.status,Object.fromEntries(response.headers));
  if(response.body)Readable.fromWeb(response.body).pipe(res);else res.end();
 }catch{res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8'}).end('The local server could not complete this request.');}
});
server.listen(Number(process.env.PORT)||3000,'127.0.0.1',()=>console.log(`Geneve preview: http://localhost:${server.address().port}`));
