# Zentro V2 — deployment and first-run checklist

This folder is a replacement build based on the supplied Zentro ZIP. It keeps the existing single-page application and adds the V2 security, verification, PWA, real-time messaging refresh, calling, and live-room layers.

## What is included

- Existing Zentro UI, Supabase Auth, profiles, posts, comments, follows, messages, stories, communities, notifications, and Founder entry point are retained.
- Feed loading is de-duplicated so the legacy feed repair calls and the newer feed renderer share one in-flight load rather than repainting/re-requesting at the same time.
- The old ten-second direct-message polling timer is replaced by Supabase Realtime message-insert subscriptions. The SQL migration adds `direct_messages` to the Realtime publication when available.
- Identity verification now asks for legal name, date of birth, ID type, a government ID image/PDF, an optional selfie holding the same ID, and an optional public profile link. The form blocks applicants under 18 and the database independently checks the age.
- Identity evidence is stored in a **private** Supabase Storage bucket. Only the applicant and the Founder can read it. The Founder review queue shows the applicant, follower count, ID type, status, and signed evidence preview. Image evidence can be zoomed. PDF evidence opens in a private signed link.
- The Founder can approve, reject, request clearer evidence, revoke an existing badge, and permanently delete uploaded identity evidence while retaining the decision record.
- There is no automatic 1,000-follower cutoff. Applicants below 1,000 followers are explicitly marked for manual Founder review.
- A database trigger enforces at most two Auth users per normalized email address, including concurrent signup attempts.
- Live video rooms, live audio rooms, and one-to-one audio/video call flows are wired to LiveKit using short-lived server-generated access tokens. LiveKit secrets stay on the server, not in `index.html`.
- The PWA manifest and service worker now support a standalone app shell and an offline cached entry page. The existing Zentro app icon is retained.

## Required one-time Supabase setup

**Do this before replacing the live site.** Make a backup of the current project first.

1. Open the Zentro Supabase project: `https://supabase.com/dashboard/project/rcmxoekbqjxdpvhwogqd`.
2. Open **SQL Editor → New query**.
3. Open `supabase/migrations/202612140001_zentro_v2_security_verification.sql`, copy the entire file, paste it into the SQL Editor, and run it.
4. Confirm that the migration completes without errors. It creates the private evidence bucket, account limit, Founder-only review functions, live-room/call tables, and Realtime publication entries.
5. Before relying on Founder access, run this check in the SQL Editor and confirm it returns your Founder account:

   ```sql
   select id, email from auth.users where id = 'd6031d1c-1c56-4480-b5e3-443c75a0612a'::uuid;
   ```

   The migration currently recognizes this Founder user ID: `d6031d1c-1c56-4480-b5e3-443c75a0612a`. This is the same Founder ID already hard-coded in the supplied Zentro application. If your actual Founder account has a different Auth user UUID, do not deploy until both the SQL function `zentro_v2_is_founder()` and the existing `ZENTRO_FOUNDER_UID` in `index.html` are updated to the correct UUID.

### Enforce the two-account email limit

The database trigger counts existing rows in `auth.users` by lower-cased email and rejects a third account. It serializes simultaneous signup attempts for the same email. Supabase may already enforce a stricter one-account-per-email rule depending on the Auth configuration; this migration does not weaken that existing rule.

### Live audio/video and live streaming setup

Live media needs a LiveKit server. The browser must never contain the LiveKit API secret or Supabase service-role key.

1. Create a LiveKit Cloud project (or configure your own LiveKit server).
2. Copy the project WebSocket URL, API key, and API secret.
3. Install the Supabase CLI on a computer, sign in, and link this project:

   ```bash
   supabase login
   supabase link --project-ref rcmxoekbqjxdpvhwogqd
   ```

4. Add the LiveKit credentials as server-side Supabase secrets:

   ```bash
   supabase secrets set LIVEKIT_URL="wss://YOUR-LIVEKIT-HOST" LIVEKIT_API_KEY="YOUR_API_KEY" LIVEKIT_API_SECRET="YOUR_API_SECRET"
   ```

5. Deploy the token function from this project folder:

   ```bash
   supabase functions deploy zentro-livekit-token
   ```

6. Keep the LiveKit API secret private. Do not paste it into `index.html`, GitHub, screenshots, or messages.

The call and live-room buttons will return a clear configuration error until this function is deployed and the LiveKit secrets are set. Microphone/camera permission must also be allowed on each device. For reliable media, use LiveKit Cloud or a correctly configured LiveKit server with TURN support.

## Deploy the website/PWA

1. Extract this ZIP.
2. Open the `Zentro-main` folder and upload the **contents of that folder** to the root of the GitHub Pages repository, replacing the old files. Keep `index.html`, `manifest.json`, `service-worker.js`, both icons, and the `supabase/` folder at the same relative paths.
3. Commit/publish the replacement to the branch configured for GitHub Pages.
4. Wait for GitHub Pages to finish publishing, then open the HTTPS site once while online. The service worker updates the app shell cache.
5. Existing installed Zentro PWAs should receive the updated service worker after the next visit/reload. If an old build persists, close Zentro fully and reopen it online so the new service worker can activate.

## Install Zentro without Google Play

Zentro V2 is a Progressive Web App (PWA). It does not need Google Play or the Play Store. On supported Android browsers, open the HTTPS Zentro link and use the in-app **Install Zentro** prompt when the browser exposes it. Confirm the browser's install prompt; the Zentro icon is then added to the home screen/app launcher and it opens in standalone mode at the login/create-account screen.

A website cannot silently install an app merely because someone taps an ordinary link. Android and browser security require a user confirmation. The browser may not expose the one-tap install prompt in every browser/version; in that case use the browser's own **Install app** or **Add to Home screen** option. iPhone/iPad uses Safari's Share → Add to Home Screen flow. A native Android APK can be distributed outside Google Play, but Android still asks the device owner to confirm installation and that is a separate signed Android build, not the PWA.

## Verification review workflow

1. A signed-in applicant opens **Settings & Safety → Apply for identity verification**.
2. They must be 18 or older, enter their legal name and date of birth, choose an ID type, and upload a government ID image/PDF. A selfie holding the same ID is optional but recommended.
3. The evidence uploads to the private `zentro-verification-private` bucket. It is not placed in the public post-images bucket.
4. The Founder opens **Founder Dashboard → Verification requests**. The Founder can inspect the applicant, see their follower count (including accounts below 1,000), open/zoom the ID image, and approve, reject, or request clearer evidence.
5. Only the Founder review RPC can add or revoke a verified badge. Email verification alone never adds the badge.
6. After a decision, the Founder can permanently delete the uploaded ID/selfie files from the review card. The status and review note remain as an audit record.

Collect and retain identity documents only when necessary. Publish a privacy notice explaining who reviews them, why they are collected, how long they are retained, and how an applicant can request deletion. Do not ask applicants to send identity documents through chat or public posts.

## First-run test plan

Use two test accounts and a private test environment before opening this build to everyone.

- [ ] Sign up and sign in with a new email; verify email confirmation still works.
- [ ] Attempt a third account with an email that already has two Auth users; the database must reject it.
- [ ] Submit verification with a date of birth under 18; the form and database must reject it.
- [ ] Submit an 18+ request with an ID image and optional selfie; confirm it appears only in the Founder queue.
- [ ] Sign in as a non-Founder and confirm the Founder dashboard and private ID evidence are inaccessible.
- [ ] Sign in as the configured Founder; inspect, zoom, request resubmission, approve, revoke, and purge a test request.
- [ ] Confirm the badge appears only after approval and disappears after revocation.
- [ ] Open Messages on two devices/accounts; send both directions and confirm new messages arrive without a ten-second polling loop.
- [ ] Configure LiveKit; test audio call, video call, decline, end-call, live audio, live video, viewer join, and host end-live on two separate devices/networks.
- [ ] Install the PWA on Android and confirm the Zentro icon launches the standalone app to the authentication screen.
- [ ] Test the site on mobile data and Wi-Fi, then check browser console and Supabase logs for permission errors.

## Important limits and deployment dependencies

- The ZIP includes the LiveKit client integration and the Supabase Edge Function source, but the actual media service cannot work until you create/provide a LiveKit project and deploy the function with its private credentials.
- The database migration must be run in the existing Supabase project. A ZIP replacement alone cannot create database tables, triggers, RLS policies, storage buckets, or Edge Function secrets.
- Browser/PWA installation always requires user confirmation; a normal website link cannot silently install an app.
- The source package does not include a native signed APK. If a downloadable APK is later required, it needs a separate Android wrapper/build, signing key, and release process.
