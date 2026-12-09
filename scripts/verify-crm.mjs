import { randomUUID } from 'node:crypto';

const input = await new Promise((resolve, reject) => {
 let buffer = '';
 if (process.stdin.isTTY) process.stdin.setRawMode(true);
 process.stdout.write('Ready for private verification JSON on stdin (input hidden).\n');
 process.stdin.setEncoding('utf8');
 const onData = chunk => {
  if (chunk.includes('\u0003')) { process.exit(130); }
  buffer += chunk;
  if (!buffer.includes('\n') && !buffer.includes('\r')) return;
  process.stdin.off('data', onData);
  if (process.stdin.isTTY) process.stdin.setRawMode(false);
  process.stdin.pause();
  try { resolve(JSON.parse(buffer.trim())); } catch { reject(new Error('Invalid verification input')); }
 };
 process.stdin.on('data', onData);
});

const crmOrigin = 'https://genevcrm.com';
const requestId = input.requestId || randomUUID();
const externalId = `geneve-web-${requestId}`;
const lookup = async () => {
 const url = new URL('/api/public/affiliate/leads/statuses', crmOrigin);
 url.searchParams.set('external_lead_id', externalId);
 url.searchParams.set('limit', '1');
 const response = await fetch(url, {headers:{Authorization:`Bearer ${input.key}`,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
 let body; try { body = await response.json(); } catch { body = {}; }
 return {status:response.status,body};
};
try {
 if (input.mode === 'probe') {
  const result = await lookup();
  console.log(JSON.stringify({httpStatus:result.status,ok:result.body.ok===true,count:result.body.count,error:result.body.error}));
  if (result.status !== 200 || result.body.ok !== true) process.exitCode = 1;
 } else if (input.mode === 'verify' || input.mode === 'check') {
  const endpoint = new URL('/api/contact', input.siteUrl);
  const payload = {name:'GENEVE INTEGRATION TEST',surname:'Do not contact',email:`geneve-test-${requestId}@example.com`,phone:'+12025550123',request_id:requestId};
  if(input.mode==='check')payload.mode='check';
  const headers = {'Content-Type':'application/json',Accept:'application/json',Origin:endpoint.origin};
  if (input.siteToken) headers['OAI-Sites-Authorization'] = `Bearer ${input.siteToken}`;
  const response = await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(30000)});
  const receipt = await response.json();
  console.log(JSON.stringify({stage:'site_submission',httpStatus:response.status,ok:receipt.ok,lead_id:receipt.lead_id,external_lead_id:externalId,error:receipt.error}));
  if(input.mode==='check')process.exit(0);
  if (!response.ok || receipt.ok !== true) throw new Error('Site did not confirm CRM acceptance; do not blindly repeat this test');
  const result = await lookup();
  const lead = result.body.leads?.find(lead=>lead.external_lead_id===externalId);
  if(result.status!==200||!lead||lead.lead_id!==receipt.lead_id) throw new Error('CRM verification did not match the accepted receipt');
  const repeat = await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(20000)});
  const repeatedReceipt = await repeat.json();
  if(!repeat.ok||repeatedReceipt.ok!==true||repeatedReceipt.lead_id!==lead.lead_id||repeatedReceipt.duplicate!==true)throw new Error('Duplicate protection did not return the existing receipt');
  console.log(JSON.stringify({verified:true,lead_id:lead.lead_id,external_lead_id:externalId,status:lead.status,duplicateSafe:true}));
 } else throw new Error('Unsupported verification mode');
} catch (error) { console.error(error.message); process.exitCode=1; }
