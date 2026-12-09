# GenevCRM contact integration

## Production on Vercel

`vercel.json` explicitly selects static hosting for `public/` and the dedicated Node.js function at `api/contact.mjs`. It overrides framework autodetection, runs syntax checks and regression tests on every Vercel build, and skips the Cloudflare Worker build. The page and assets are served directly by the CDN even if the contact API or CRM is unavailable.

Configure `GENEVCRM_AFFILIATE_API_KEY` as a private Vercel production environment variable. The function reads it at runtime; it is never included in public files. New enquiries use `platform: "Ger"`.

`server.mjs` is for local development only. It must not be selected as the Vercel production entrypoint: it runs a build and starts a listening server. The `.openai` configuration and `npm run build` remain available for the separate Cloudflare Worker deployment.

Run `npm test` and `npm run check` before publishing. The Vercel tests cover function startup without generated files, missing-secret failure, payload mapping through the production entrypoint, and visitor rate-limit separation.

## Shared contact handler

The form submits to the same-origin `POST /api/contact` Worker route. The server validates the four fields and forwards them as `first_name`, `last_name`, `full_name`, `email`, and `phone`, with platform `Ger` and a unique `geneve-web-<UUID>` external reference.

`GENEVCRM_AFFILIATE_API_KEY` is a private Sites runtime secret. Never put its value in the public directory, hosting manifest, source, or build output. `.env.example` contains its name only.

Each browser attempt retains an opaque request reference, contact fingerprint, and confirmation state in session storage. The typed contact details are not stored there. The server checks the CRM status endpoint for that reference before ingesting, including for previously assigned leads. Concurrent requests within a Worker instance share one upstream request. If acceptance is uncertain, retries check status first rather than blindly reposting.

The CRM must keep its documented affiliate status endpoint available for these checks. This integration does not claim global transactional exactly-once delivery; a CRM-wide unique constraint on `external_lead_id` would provide stronger protection against deliberate cross-instance replay. Normal double-clicks, browser retries, and accepted leads are handled by the browser state, shared in-flight requests, and CRM status checks.

Commands:

- `npm run check` checks source syntax.
- `npm test` tests validation, mapping, retries, duplicate handling, and safe failures without using live credentials.
- `npm run build` embeds the public website in the Worker deployment artifact.
- `npm run dev` builds and serves the same Worker locally. Supply the secret through your environment for live local delivery; without it, submissions return a clear service error.

`scripts/verify-crm.mjs` accepts credentials through hidden stdin. Probe mode is read-only. Verify mode intentionally creates one clearly labelled test lead, confirms its CRM receipt, then confirms that repeating the same external reference returns the existing lead. Do not blindly rerun a live test after an ambiguous response.
