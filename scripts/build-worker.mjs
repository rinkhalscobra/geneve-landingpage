import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const project=path.resolve(fileURLToPath(new URL('../',import.meta.url)));
const publicRoot=path.join(project,'public');const output=path.join(project,'dist');
if(output===project||!output.startsWith(project+path.sep)||!fs.existsSync(path.join(publicRoot,'index.html')))throw new Error('Unsafe or incomplete build paths');
const hosting=JSON.parse(fs.readFileSync(path.join(project,'.openai/hosting.json'),'utf8'));
if(hosting.static)throw new Error('The server build must not declare static hosting');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png'};
const assets={};
function walk(directory){for(const entry of fs.readdirSync(directory,{withFileTypes:true})){const filename=path.join(directory,entry.name);if(entry.isDirectory())walk(filename);else if(entry.isFile()){const bytes=fs.readFileSync(filename);const name='/'+path.relative(publicRoot,filename).split(path.sep).join('/');assets[name]=[types[path.extname(filename)]||'application/octet-stream',bytes.toString('base64'),'"'+createHash('sha256').update(bytes).digest('hex')+'"'];}else throw new Error('Asset tree must contain regular files only');}}
walk(publicRoot);
const worker=fs.readFileSync(path.join(project,'worker/index.mjs'),'utf8');
// Every deployable file is embedded; runtime secrets are supplied by Sites, never bundled.
const bundle=`const __GENEVE_ASSETS__=${JSON.stringify(assets)};\n${worker}`;
fs.rmSync(output,{recursive:true,force:true});fs.mkdirSync(path.join(output,'server'),{recursive:true});fs.mkdirSync(path.join(output,'.openai'),{recursive:true});
fs.writeFileSync(path.join(output,'server/index.js'),bundle);fs.writeFileSync(path.join(output,'.openai/hosting.json'),JSON.stringify(hosting,null,2)+'\n');
console.log(`Built Worker with ${Object.keys(assets).length} embedded assets (${Buffer.byteLength(bundle)} bytes).`);
