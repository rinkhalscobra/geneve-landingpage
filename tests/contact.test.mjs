import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createApp,validateContact} from '../worker/index.mjs';
const origin='https://geneve.example';const env={GENEVCRM_AFFILIATE_API_KEY:'unit-test-secret'};
const details=(extra={})=>({name:'Max',surname:'Mustermann',email:'max@example.com',phone:'+49 (170) 1234567',request_id:randomUUID(),...extra});
const request=(body,headers={})=>new Request(origin+'/api/contact',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
const noLeads=()=>reply({ok:true,count:0,leads:[]});

test('validates contact fields, lengths, shape, and request identifiers',()=>{
 assert.deepEqual(validateContact(details()).issues,{});
 for(const body of [null,[],details({name:'  '}),details({name:'a'.repeat(81)}),details({email:'invalid'}),details({phone:'-------'}),details({request_id:'not-a-uuid'}),details({unexpected:true})])assert.ok(Object.keys(validateContact(body).issues).length);
});
test('rejects invalid requests and missing configuration before contacting the CRM',async()=>{
 let calls=0;const app=createApp({upstreamFetch:async()=>{calls++;return noLeads();}});
 assert.equal((await app(new Request(origin+'/api/contact'),env)).status,405);
 assert.equal((await app(request(details(),{Origin:'https://outside.example'}),env)).status,403);
 assert.equal((await app(request(details(),{'Content-Type':'text/plain'}),env)).status,415);
 assert.equal((await app(request(details({email:'invalid'})),env)).status,400);
 assert.equal((await app(request(details()),{})).status,503);assert.equal(calls,0);
});
test('maps all four fields correctly and keeps the secret in upstream headers only',async()=>{
 const body=details();let posted;
 const app=createApp({upstreamFetch:async(url,options)=>{
  assert.equal(url.origin,'https://genevcrm.com');assert.equal(options.headers.Authorization,'Bearer unit-test-secret');assert.equal(options.redirect,'manual');
  if(url.pathname.endsWith('/statuses')){assert.equal(url.searchParams.get('external_lead_id'),'geneve-web-'+body.request_id);return noLeads();}
  posted=JSON.parse(options.body);return reply({ok:true,lead_id:'crm-lead-1'},201);
 }});
 const response=await app(request(body),env);const receipt=await response.json();
 assert.equal(response.status,201);assert.equal(receipt.ok,true);assert.equal(receipt.lead_id,'crm-lead-1');assert.equal(response.headers.get('cache-control'),'no-store');
 assert.deepEqual({first:posted.first_name,last:posted.last_name,email:posted.email,phone:posted.phone},{first:'Max',last:'Mustermann',email:'max@example.com',phone:'+491701234567'});assert.equal(posted.platform,'Geneve landing page');assert.equal(posted.external_lead_id,'geneve-web-'+body.request_id);assert.ok(!JSON.stringify(receipt).includes(env.GENEVCRM_AFFILIATE_API_KEY));
});
test('finds an existing assigned lead without reposting it',async()=>{
 const body=details();let posts=0;const app=createApp({upstreamFetch:async(url,options)=>{if(options.method==='POST')posts++;return reply({ok:true,leads:[{lead_id:'assigned-lead',external_lead_id:'geneve-web-'+body.request_id,status:'converted'}]});}});
 const response=await app(request(body),env);assert.equal(response.status,200);assert.deepEqual((await response.json()).duplicate,true);assert.equal(posts,0);
});
test('coalesces concurrent submissions and rejects conflicting reuse of the same ID',async()=>{
 const body=details();let posts=0;let release;const gate=new Promise(resolve=>release=resolve);let started;const signal=new Promise(resolve=>started=resolve);
 const app=createApp({upstreamFetch:async(url,options)=>{if(!options.method)return noLeads();posts++;started();await gate;return reply({ok:true,lead_id:'one-lead'},201);}});
 const first=app(request(body),env);await signal;const second=app(request(body),env);const conflict=await app(request({...body,name:'Different'}),env);assert.equal(conflict.status,409);release();const responses=await Promise.all([first,second]);assert.equal(posts,1);for(const r of responses)assert.equal((await r.json()).lead_id,'one-lead');
});
test('confirms acceptance after a lost ingest response instead of sending again',async()=>{
 const body=details();let accepted=false,posts=0;const app=createApp({upstreamFetch:async(url,options)=>{if(options.method==='POST'){posts++;accepted=true;throw new Error('connection lost');}return accepted?reply({ok:true,leads:[{lead_id:'accepted-before-timeout',external_lead_id:'geneve-web-'+body.request_id}]}):noLeads();}});
 const result=await (await app(request(body),env)).json();assert.equal(result.ok,true);assert.equal(result.lead_id,'accepted-before-timeout');assert.equal(posts,1);
});
test('an uncertain submission returns a check-only state, and checking never ingests',async()=>{
 let posts=0;const app=createApp({upstreamFetch:async(url,options)=>{if(options.method==='POST'){posts++;throw new Error('timeout');}return noLeads();}});const body=details();const first=await app(request(body),env);assert.equal(first.status,202);assert.equal((await first.json()).retry_mode,'check');const check=await app(request({...body,mode:'check'}),env);assert.equal(check.status,409);assert.equal((await check.json()).retry_mode,'submit');assert.equal(posts,1);
});
test('never treats a failed CRM response as successful or exposes upstream errors',async()=>{
 for(const crmStatus of [200,400,401,500]){
  const app=createApp({upstreamFetch:async(url,options)=>options.method==='POST'?reply({ok:false,error:'private-upstream-error'},crmStatus):noLeads()});
  const response=await app(request(details()),env);const text=await response.text();assert.equal(JSON.parse(text).ok,false);assert.ok(!text.includes('private-upstream-error'));assert.ok(!text.includes('unit-test-secret'));
 }
});
test('handles unavailable status lookups without blindly ingesting',async()=>{
 let posts=0;const app=createApp({upstreamFetch:async(url,options)=>{if(options.method==='POST')posts++;return reply({error:'service_unavailable'},503);}});
 assert.equal((await app(request(details()),env)).status,503);assert.equal(posts,0);
});
test('calls the runtime fetch with its global receiver',async()=>{
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async function(){assert.equal(this,globalThis);return noLeads();};
 try{
  const app=createApp();const response=await app(request(details({mode:'check'})),env);
  assert.equal(response.status,409);assert.equal((await response.json()).error,'not_received');
 }finally{globalThis.fetch=originalFetch;}
});
test('rejects oversized and malformed JSON bodies',async()=>{
 const app=createApp();assert.equal((await app(request(details({name:'x'.repeat(5000)})),env)).status,413);
 const malformed=new Request(origin+'/api/contact',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{'});assert.equal((await app(malformed,env)).status,400);
});
test('serves embedded assets with correct types and conditional caching',async()=>{
 const app=createApp({assets:{'/index.html':['text/html; charset=utf-8',Buffer.from('<h1>Geneve</h1>').toString('base64'),'"asset-hash"']}});
 const response=await app(new Request(origin));assert.equal(await response.text(),'<h1>Geneve</h1>');assert.match(response.headers.get('content-type'),/text\/html/);assert.equal((await app(new Request(origin,{headers:{'If-None-Match':'"asset-hash"'}}))).status,304);assert.equal((await app(new Request(origin+'/missing'))).status,404);
});
