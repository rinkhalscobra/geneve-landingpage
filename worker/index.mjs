const CRM_ORIGIN = 'https://genevcrm.com';
const INGEST_PATH = '/api/public/affiliate/leads/ingest';
const STATUS_PATH = '/api/public/affiliate/leads/statuses';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 4096;
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {status, headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});

export function validateContact(body) {
 const issues = {};
 if (!body || typeof body !== 'object' || Array.isArray(body)) return {issues:{form:'Please check your contact details.'}};
 const allowed = new Set(['name','surname','email','phone','request_id','mode']);
 if (Object.keys(body).some(key=>!allowed.has(key))) issues.form='Please reload the page and try again.';
 const fields = {};
 for (const [field,max] of [['name',80],['surname',80],['email',254],['phone',32]]) {
  if(typeof body[field]!=='string'||!body[field].trim()||body[field].trim().length>max||/[\u0000-\u001f\u007f]/.test(body[field])) issues[field]=`Please enter a valid ${field==='phone'?'phone number':field==='email'?'email address':field}.`;
  else fields[field]=body[field].trim();
 }
 if(fields.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email))issues.email='Please enter a valid email address.';
 if(fields.phone){const digits=fields.phone.replace(/\D/g,'');if(!/^[+\d\s().-]+$/.test(fields.phone)||digits.length<7||digits.length>15||(fields.phone.includes('+')&&(!fields.phone.startsWith('+')||fields.phone.indexOf('+',1)!==-1)))issues.phone='Please enter a valid phone number, including your country code.';else fields.phone=(fields.phone.startsWith('+')?'+':'')+digits;}
 if(typeof body.request_id!=='string'||!UUID.test(body.request_id))issues.form='Please reload the page and try again.';
 if(body.mode!==undefined&&!['submit','check'].includes(body.mode))issues.form='Please reload the page and try again.';
 return {issues,fields,requestId:body.request_id,mode:body.mode||'submit'};
}

async function readJsonBody(request) {
 const length=Number(request.headers.get('content-length'));
 if(Number.isFinite(length)&&length>MAX_BODY_BYTES)throw new Error('too_large');
 if(!request.body)throw new Error('invalid_json');
 const reader=request.body.getReader();const chunks=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BODY_BYTES){await reader.cancel();throw new Error('too_large');}chunks.push(value);}}
 finally{reader.releaseLock();}
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw new Error('invalid_json');}
}

export function createApp({upstreamFetch=(input,init)=>globalThis.fetch(input,init),assets={},clock=()=>Date.now()}={}) {
 const inFlight=new Map();const limits=new Map();const decodedAssets=new Map();
 const crmFetch=(path,key,options={})=>upstreamFetch(new URL(path,CRM_ORIGIN),{...options,headers:{Authorization:`Bearer ${key}`,Accept:'application/json',...(options.headers||{})},redirect:'error',signal:AbortSignal.timeout(10000)});
 async function lookup(key,externalId) {
  const query=new URLSearchParams({external_lead_id:externalId,limit:'1'});
  const response=await crmFetch(`${STATUS_PATH}?${query}`,key);
  let result;try{result=await response.json();}catch{console.warn('GenevCRM lookup response was not JSON',{status:response.status,contentType:response.headers.get('content-type')});throw new Error('crm_unavailable');}
  if(!response.ok||result.ok!==true||!Array.isArray(result.leads)){console.warn('GenevCRM lookup rejected',{status:response.status,code:typeof result.error==='string'&&/^[a-z_]{1,60}$/.test(result.error)?result.error:'unexpected_response'});throw new Error('crm_unavailable');}
  return result.leads.find(lead=>lead.external_lead_id===externalId&&typeof lead.lead_id==='string')||null;
 }
 const accepted=(leadId,externalId,duplicate=false)=>({body:{ok:true,lead_id:leadId,external_lead_id:externalId,duplicate},status:duplicate?200:201});
 async function submit(data,key) {
  const externalId=`geneve-web-${data.requestId}`;
  let existing;try{existing=await lookup(key,externalId);}catch(error){console.warn('GenevCRM lookup unavailable',{category:error.name,detail:String(error.message||'').replaceAll(key,'[redacted]').slice(0,200)});return {body:{ok:false,error:'crm_unavailable',retry_mode:data.mode==='check'?'check':'submit'},status:503};}
  if(existing)return accepted(existing.lead_id,externalId,true);
  if(data.mode==='check')return {body:{ok:false,error:'not_received',retry_mode:'submit'},status:409};
  const payload={first_name:data.fields.name,last_name:data.fields.surname,full_name:`${data.fields.name} ${data.fields.surname}`,email:data.fields.email,phone:data.fields.phone,platform:'Geneve landing page',external_lead_id:externalId,payload:{source:'geneve_contact_form',page:'/',form_version:1}};
  let response,result;
  try{
   response=await crmFetch(INGEST_PATH,key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   result=await response.json();
   if((response.status===201||response.status===200)&&result.ok===true&&typeof result.lead_id==='string'&&result.lead_id)return accepted(result.lead_id,externalId,result.duplicate===true);
   if([400,401,403,413,422].includes(response.status))return {body:{ok:false,error:'crm_rejected',retry_mode:'submit'},status:503};
  }catch{ /* The CRM may have accepted the lead before the response was lost. */ }
  try{const lead=await lookup(key,externalId);if(lead)return accepted(lead.lead_id,externalId,true);}catch{ /* Confirmation is retried only through a read, never a blind POST. */ }
  return {body:{ok:false,error:'confirmation_pending',retry_mode:'check'},status:202};
 }

 return async function handle(request,env={}) {
  const url=new URL(request.url);
  if(url.pathname==='/api/contact'){
   if(request.method!=='POST')return json({ok:false,error:'method_not_allowed'},405,{Allow:'POST'});
   const origin=request.headers.get('origin');const fetchSite=request.headers.get('sec-fetch-site');
   if((origin&&origin!==url.origin)||(fetchSite&&fetchSite!=='same-origin'&&fetchSite!=='none'))return json({ok:false,error:'forbidden'},403);
   if(!(request.headers.get('content-type')||'').toLowerCase().startsWith('application/json'))return json({ok:false,error:'unsupported_media_type'},415);
   const identity=request.headers.get('oai-authenticated-user-id')||request.headers.get('cf-connecting-ip')||'private-site';const now=clock();const bucket=limits.get(identity);if(bucket&&bucket.until>now&&bucket.count>=15)return json({ok:false,error:'rate_limited'},429,{'Retry-After':'60'});limits.set(identity,bucket&&bucket.until>now?{...bucket,count:bucket.count+1}:{count:1,until:now+60000});if(limits.size>1000)for(const [id,entry]of limits)if(entry.until<=now)limits.delete(id);
   let body;try{body=await readJsonBody(request);}catch(error){return json({ok:false,error:error.message==='too_large'?'payload_too_large':'invalid_json'},error.message==='too_large'?413:400);}
   const data=validateContact(body);if(Object.keys(data.issues).length)return json({ok:false,error:'validation_failed',issues:data.issues},400);
   const key=env.GENEVCRM_AFFILIATE_API_KEY;if(typeof key!=='string'||!key)return json({ok:false,error:'service_unavailable',retry_mode:data.mode},503);
   const fingerprint=JSON.stringify(data.fields);const previous=inFlight.get(data.requestId);
   if(previous){if(previous.fingerprint!==fingerprint)return json({ok:false,error:'request_conflict'},409);const result=await previous.promise;return json(result.body,result.status);}
   const promise=submit(data,key);inFlight.set(data.requestId,{fingerprint,promise});
   try{const result=await promise;return json(result.body,result.status);}catch{return json({ok:false,error:'confirmation_pending',retry_mode:'check'},202);}finally{inFlight.delete(data.requestId);}
  }
  if(url.pathname.startsWith('/api/'))return json({ok:false,error:'not_found'},404);
  if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}});
  const pathname=url.pathname==='/'?'/index.html':url.pathname;const asset=assets[pathname];
  if(!asset)return new Response('Not found',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  const [type,base64,etag]=asset;const headers={'Content-Type':type,ETag:etag,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'};
  if(request.headers.get('if-none-match')===etag)return new Response(null,{status:304,headers});
  if(request.method==='HEAD')return new Response(null,{headers});
  if(!decodedAssets.has(pathname))decodedAssets.set(pathname,Uint8Array.from(atob(base64),c=>c.charCodeAt(0)));
  return new Response(decodedAssets.get(pathname),{headers});
 };
}

export default {fetch:createApp({assets:typeof __GENEVE_ASSETS__==='undefined'?{}:__GENEVE_ASSETS__})};
