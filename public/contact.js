'use strict';
(() => {
 const form=document.querySelector('#contact-form');
 const status=document.querySelector('#contact-status');
 const button=form.querySelector('[type="submit"]');
 const fields=[...form.querySelectorAll('input')];
 const storageKey='geneve-contact-receipt-v1';
 let sending=false;
 let memoryAttempt=null;
 const readAttempt=()=>{if(memoryAttempt)return memoryAttempt;try{const value=JSON.parse(sessionStorage.getItem(storageKey));return value&&typeof value.id==='string'&&typeof value.fingerprint==='string'?value:null;}catch{return memoryAttempt;}};
 const saveAttempt=value=>{memoryAttempt=value;try{sessionStorage.setItem(storageKey,JSON.stringify(value));}catch{/* In-memory protection remains available when storage is disabled. */}};
 function errorFor(input){
  const value=input.value.trim();
  if(!value)return `Please enter your ${input.name==='phone'?'phone number':input.name==='email'?'email address':input.name}.`;
  if(input.name==='email'&&(input.validity.typeMismatch||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)))return 'Please enter a valid email address.';
  if(input.name==='phone'){const digits=value.replace(/\D/g,'');if(!/^[+\d\s().-]+$/.test(value)||digits.length<7||digits.length>15||(value.includes('+')&&(!value.startsWith('+')||value.indexOf('+',1)!==-1)))return 'Please enter a valid phone number, including your country code.';}
  return '';
 }
 function validate(input){const error=errorFor(input);document.querySelector(`#${input.id}-error`).textContent=error;input.setAttribute('aria-invalid',String(Boolean(error)));return !error;}
 function setStatus(message,state){status.textContent=message;status.dataset.state=state;status.hidden=false;}
 fields.forEach(input=>{input.addEventListener('blur',()=>{if(input.value.trim()||input.hasAttribute('aria-invalid'))validate(input);});input.addEventListener('input',()=>{if(input.getAttribute('aria-invalid')==='true')validate(input);});});
 async function identify(payload){
  const bytes=new TextEncoder().encode(JSON.stringify(payload));
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const fingerprint=[...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
  const previous=readAttempt();
  return previous?.fingerprint===fingerprint?previous:{id:crypto.randomUUID(),fingerprint,mode:'submit'};
 }
 function confirm(name,attempt,result){
  saveAttempt({...attempt,mode:'accepted',leadId:result.lead_id});
  setStatus(`Thank you, ${name}. Your enquiry has been received. We look forward to speaking with you.`,'success');
  form.reset();fields.forEach(input=>{input.removeAttribute('aria-invalid');document.querySelector(`#${input.id}-error`).textContent='';});
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(sending)return;
  const validation=fields.map(validate);if(validation.includes(false)){fields[validation.indexOf(false)].focus();return;}
  const payload=Object.fromEntries(fields.map(input=>[input.name,input.value.trim()]));
  // Canonical formatting keeps retries attached to the same contact request.
  payload.email=payload.email.toLowerCase();payload.phone=(payload.phone.startsWith('+')?'+':'')+payload.phone.replace(/\D/g,'');
  sending=true;button.disabled=true;button.textContent='Sending your request…';status.hidden=true;
  let attempt;let nextLabel='Request a conversation';
  try{
   attempt=await identify(payload);
   if(attempt.mode==='accepted'&&attempt.leadId){confirm(payload.name,attempt,{lead_id:attempt.leadId});return;}
   const mode=attempt.mode==='check'?'check':'submit';
   if(mode==='check')button.textContent='Checking your request…';
   saveAttempt({...attempt,mode:'check'});
   const response=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({...payload,request_id:attempt.id,mode}),credentials:'same-origin',signal:AbortSignal.timeout(35000)});
   const result=await response.json();
   if((response.status===200||response.status===201)&&result.ok===true&&typeof result.lead_id==='string'&&result.lead_id){confirm(payload.name,attempt,result);return;}
   if(response.status===400&&result.error==='validation_failed'){
    saveAttempt({...attempt,mode:'submit'});
    for(const input of fields){const message=result.issues?.[input.name];if(typeof message==='string'){document.querySelector(`#${input.id}-error`).textContent=message;input.setAttribute('aria-invalid','true');}}
    fields.find(input=>input.getAttribute('aria-invalid')==='true')?.focus();setStatus('Please check the highlighted contact details.','error');return;
   }
   const retryMode=result.retry_mode==='submit'?'submit':'check';saveAttempt({...attempt,mode:retryMode});
   if(result.error==='confirmation_pending'){
    nextLabel='Check request status';setStatus('We are confirming your enquiry. Please check its status before sending it again. Your details are still here.','pending');
   }else if(result.error==='not_received'){
    nextLabel='Try sending again';setStatus('Your enquiry has not been received yet. You can try sending it again. Your details are still here.','error');
   }else if(response.status===429){
    nextLabel=retryMode==='check'?'Check request status':'Try again';setStatus('Please wait a minute before trying again. Your details are still here.','error');
   }else{
    nextLabel=retryMode==='check'?'Check request status':'Try again';setStatus('We could not confirm your enquiry right now. Please try again. Your details are still here.','error');
   }
  }catch{
   if(attempt){saveAttempt({...attempt,mode:'check'});nextLabel='Check request status';}
   setStatus('We could not confirm your enquiry. Check its status before sending it again. Your details are still here.','error');
  }finally{sending=false;button.disabled=false;button.textContent=nextLabel;}
 });
})();
