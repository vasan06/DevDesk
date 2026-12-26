# DevDesk · Build 12

## Surface finishes

The breadboard uses isolated resin materials. Metal tools use directional roughness under the existing Ultra lights.

## Wiring changes

All eight leads share a circuit check when plugging in or restoring power. A short on any lead takes priority. Cancelled drags preserve the existing connection. To unplug an occupied socket, select its own lead first.

A Three.js electronics workbench for Keerthivasan R’s portfolio. The visitor tour, interactive lab and owner studio share the same models and pin layout. Power, pulses, measurements and overload effects are visual simulations. The gas module uses MQ-3 geometry. A real microphone can supply the waveform. Speech captions require separate consent and browser support.

## Local owner login

Use Node 24 and run `npm ci` on a fresh checkout. Run `npm run admin:setup` in your terminal. Choose a username, optional email and a password of 12–256 characters. Password input stays hidden. Start `npm run dev` and open `/admin` on the printed local URL. The credentials work without GitHub or Vercel. Sign out under Publish.

The setup command saves a salted scrypt verifier in your home directory under `.devdesk/admin.json`. Repeat setup to reset it. Local sessions expire after one hour or a server restart. The local studio saves drafts and previews in this browser. Only a hosted instance with a repository token can create PRs.

## Run and verify

Use Node 24, run `npm ci`, then `npm run dev`. Production uses `npm run build` and the `dist` directory. Keep the repository root as the working directory so Vercel can find the api directory. The web build loads separate GLB assets. Ultra rendering uses native device pixel ratio, antialiasing, environment lighting and a 4096 shadow map. Low-power devices may run slowly.

Run `npm test`, `npm run build`, `npm run test:package`, `npm run test:browser`, `npm run test:review` (includes the studio checks). Browser checks use Chromium and controlled frames. API tests mock GitHub and verify signed sessions across instances. Test hosted sign-in separately after configuration.

## Build a layout

Visit /admin and sign in with your username or email and password. Select or drag modules on the mat. The physical core stays anchored. Five sensor types can be repositioned and rotated, with room for up to three additional modules. Select a free Arduino signal pin and a portfolio channel for each module. Jumper geometry follows the pins. Additional ultrasonic modules share a simulated trigger.

Use Content to edit eight channels, reorder pages, replace the ASCII portrait and attach PNG, JPEG, WebP or PDF files. Use public portfolio material only. Uploads are limited to 3 MiB per file and 6 MiB per draft, with up to ten new files. Drafts are stored in IndexedDB on the current browser. Unsaved drafts do not sync across devices. Clear site storage on shared computers when finished.

Preview loads the draft into the visitor experience. Publish creates a branch and a pull request for review. Merging to main triggers a deployment when Vercel is connected. The public workbench loads public/workbench.json. Visitor actions stay in memory. Reset restores the public layout.

## Vercel deployment

Import `vasan06/DevDesk` into Vercel. Choose Vite, repository root, Node 24, build command `npm run build`, output `dist`. Deploy from main after merging. The public portfolio works without any credentials.

For owner login, add these server-side Production environment variables, then redeploy:

- `SITE_ORIGIN` — exact HTTPS origin (no trailing slash).
- `ADMIN_USERNAME` — your existing local username. `ADMIN_EMAIL` is optional.
- `ADMIN_PASSWORD` — your existing local password (12+ characters).
- `ADMIN_SESSION_SECRET` — separate random secret. Generate with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
- `DEV_DESK_TOKEN` — optional fine-grained GitHub token with contents and pull request write access for this repository. This enables PR publication. Without it, drafts and preview still work.

Never put these in VITE_ variables, source code or chat. No Redis, OAuth or KV binding is needed. Hosted sessions are signed, expire after 30 minutes and are invalidated by a credential change. Sign-out removes the browser cookie. A copied token remains valid until expiry or secret rotation because sessions are stateless. Login throttling is per function instance. Configure a Vercel Firewall rate limit for POST /api/login if available. Use a strong unique password and protect your device. The standalone HTML is intended only for personal offline editing and should not be uploaded to a public host. Locally served /admin uses the existing password gate.

The Vercel request body limit is 4.5 MB by default. DevDesk caps publication payloads at 4 MiB; export larger drafts or remove attachments before publishing.

## Offline review

Run `npm run standalone` after building. Open DevDesk_Circuit_World.html and append #studio to its local file URL for the editor. The offline version uses the bundled baseline and can save drafts locally. It has no publishing credentials. Use the hosted editor to open a PR.

Three.js licensing is in licenses/three-MIT.txt.
Use Home and End to jump to the first and last tour stops. The camera eases into each stop and respects reduced motion.
The microphone scope reports digital RMS in dBFS and flags clipping. This reading is relative to digital full scale.
During overload, switch off USB within five seconds to cancel the effects and audio. After the blast, the workbench resets automatically at ten seconds.
Use Portfolio to search every section by keyword. Clear the search to return to the selected section.
The viewport tracks native pixel density after rotation. Hidden tabs pause rendering. Browser checks cover portrait and landscape and exercise the owner studio separately.

## Deployment checks

The package test verifies the generated workbench, Vercel configuration, response header rules and server file exclusions. After deployment run `node scripts/release-check.mjs https://YOUR-HOST` against the configured production origin. It performs read-only checks without cookies or credentials. Verify owner sign-in separately.

## Rendering

Build 12 keeps native pixel density, full textures, model detail, antialiasing and 4096 shadows. Mat grain is painted in one pixel buffer, portrait rasterization is lazy, and wire constraints and angle tables are reused. Moving wire bounds enable frustum culling, and two bounded model loaders avoid idle gaps. Actual frame pacing depends on GPU and browser.
