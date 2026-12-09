import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import endpoint from '../api/contact.mjs';

const origin='https://www.geneveopportunities.com';
const contact=(ip,extra={})=>new Request(origin+'/api/contact',{
 method:'POST',headers:{Origin:origin,'Content-Type':'application/json','x-vercel-forwarded-for':ip},
 body:JSON.stringify({name:'Max',surname:'Mustermann',email:'max@example.com',phone:'+491701234567',request_id:randomUUID(),...extra})
});

test('Vercel API starts without a build, generated assets, or a configured CRM key',async()=>{
 const original=process.env.GENEVCRM_AFFILIATE_API_KEY;
 delete process.env.GENEVCRM_AFFILIATE_API_KEY;
 try{
  const method=await endpoint.fetch(new Request(origin+'/api/contact'));
  assert.equal(method.status,405);assert.equal(method.headers.get('allow'),'POST');
  const response=await endpoint.fetch(contact('192.0.2.1'));
  assert.equal(response.status,503);assert.equal((await response.json()).error,'service_unavailable');
 }finally{if(original===undefined)delete process.env.GENEVCRM_AFFILIATE_API_KEY;else process.env.GENEVCRM_AFFILIATE_API_KEY=original;}
});

test('Vercel passes its private runtime key and submits the contact with platform Ger',async()=>{
 const previousFetch=globalThis.fetch;const previousKey=process.env.GENEVCRM_AFFILIATE_API_KEY;let posted;
 process.env.GENEVCRM_AFFILIATE_API_KEY='vercel-unit-secret';
 globalThis.fetch=async(url,options)=>{
  assert.equal(url.origin,'https://genevcrm.com');assert.equal(options.headers.Authorization,'Bearer vercel-unit-secret');assert.equal(options.redirect,'manual');
  if(url.pathname.endsWith('/statuses'))return Response.json({ok:true,leads:[]});
  posted=JSON.parse(options.body);return Response.json({ok:true,lead_id:'vercel-test-lead'},{status:201});
 };
 try{
  const response=await endpoint.fetch(contact('192.0.2.2'));
  assert.equal(response.status,201);const body=await response.text();assert.equal(JSON.parse(body).lead_id,'vercel-test-lead');assert.ok(!body.includes('vercel-unit-secret'));
  assert.equal(posted.platform,'Ger');assert.equal(posted.first_name,'Max');assert.equal(posted.last_name,'Mustermann');assert.equal(posted.email,'max@example.com');assert.equal(posted.phone,'+491701234567');
 }finally{globalThis.fetch=previousFetch;if(previousKey===undefined)delete process.env.GENEVCRM_AFFILIATE_API_KEY;else process.env.GENEVCRM_AFFILIATE_API_KEY=previousKey;}
});

test('Vercel rate limits visitors separately and ignores spoofed Sites identity headers',async()=>{
 const previousKey=process.env.GENEVCRM_AFFILIATE_API_KEY;delete process.env.GENEVCRM_AFFILIATE_API_KEY;
 try{
  for(let i=0;i<15;i++)assert.equal((await endpoint.fetch(contact('192.0.2.3'))).status,503);
  const limited=contact('192.0.2.3');limited.headers.set('oai-authenticated-user-id','spoofed-identity');
  assert.equal((await endpoint.fetch(limited)).status,429);
  assert.equal((await endpoint.fetch(contact('192.0.2.4'))).status,503);
 }finally{if(previousKey===undefined)delete process.env.GENEVCRM_AFFILIATE_API_KEY;else process.env.GENEVCRM_AFFILIATE_API_KEY=previousKey;}
});
