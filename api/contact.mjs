import {createApp} from '../worker/index.mjs';

// Vercel serves public/ directly. Only the contact API needs a function.
// Do not import server.mjs: it builds files and starts a local HTTP server.
const handle=createApp({
 identifyClient:request=>request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim()||'vercel-unknown'
});

export default {
 async fetch(request) {
  return handle(request,{GENEVCRM_AFFILIATE_API_KEY:process.env.GENEVCRM_AFFILIATE_API_KEY});
 }
};
