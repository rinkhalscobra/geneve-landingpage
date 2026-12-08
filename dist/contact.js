'use strict';
(() => {
 const form = document.querySelector('#contact-form');
 const status = document.querySelector('#contact-status');
 const button = form.querySelector('[type="submit"]');
 const fields = [...form.querySelectorAll('input')];
 let sending = false;
 function errorFor(input) {
  const value = input.value.trim();
  if (!value) return `Please enter your ${input.name === 'phone' ? 'phone number' : input.name === 'email' ? 'email address' : input.name}.`;
  if (input.name === 'email' && input.validity.typeMismatch) return 'Please enter a valid email address.';
  if (input.name === 'phone') {
   const digits = value.replace(/\D/g, '');
   if (!/^[+\d\s().-]+$/.test(value) || digits.length < 7 || digits.length > 15 || (value.includes('+') && (!value.startsWith('+') || value.indexOf('+', 1) !== -1))) return 'Please enter a valid phone number, including your country code.';
  }
  return '';
 }
 function validate(input) {
  const error = errorFor(input);
  document.querySelector(`#${input.id}-error`).textContent = error;
  input.setAttribute('aria-invalid', String(Boolean(error)));
  return !error;
 }
 function setStatus(message, state) { status.textContent = message; status.dataset.state = state; status.hidden = false; }
 fields.forEach(input => {
  input.addEventListener('blur', () => { if (input.value.trim() || input.hasAttribute('aria-invalid')) validate(input); });
  input.addEventListener('input', () => { if (input.getAttribute('aria-invalid') === 'true') validate(input); });
 });
 form.addEventListener('submit', async event => {
  event.preventDefault();
  if (sending) return;
  const results = fields.map(validate);
  if (results.includes(false)) { fields[results.indexOf(false)].focus(); return; }
  sending = true; button.disabled = true; button.textContent = 'Sending your request…'; status.hidden = true;
  try {
   const configResponse = await fetch('contact-config.json', {cache:'no-store'});
   if (!configResponse.ok) throw new Error('configuration');
   const config = await configResponse.json();
   if (!config.endpoint) { setStatus('Enquiry delivery is not connected yet. Your details have not been sent or saved.', 'error'); return; }
   const endpoint = new URL(config.endpoint, window.location.href);
   if (endpoint.protocol !== 'https:' && endpoint.origin !== window.location.origin) throw new Error('configuration');
   const payload = Object.fromEntries(fields.map(input => [input.name, input.value.trim()]));
   const response = await fetch(endpoint.href, {method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
   if (!response.ok) throw new Error('submission');
   const contentType = response.headers.get('content-type') || '';
   if (contentType.includes('application/json')) { const result = await response.json(); if (result.success === false || result.success === 'false' || result.error) throw new Error('submission'); }
   setStatus(`Thank you, ${payload.name}. Your enquiry has been sent. We look forward to speaking with you.`, 'success');
   form.reset(); fields.forEach(input => { input.removeAttribute('aria-invalid'); document.querySelector(`#${input.id}-error`).textContent = ''; });
  } catch { setStatus('Your enquiry could not be sent. Please try again. Your details are still here.', 'error'); }
  finally { sending = false; button.disabled = false; button.textContent = 'Request a conversation'; }
 });
})();
