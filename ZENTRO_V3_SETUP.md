# Zentro complete package — deployment guide

## 1. Supabase SQL (preserve existing data)
1. Open Supabase Dashboard → SQL Editor → New query.
2. Run the existing `202612140001_zentro_v2_security_verification.sql` only if it has not already been applied. If it has already succeeded, do not rerun unless advised.
3. Open and run `supabase/migrations/202612150001_zentro_engagement_notifications.sql`. It adds engagement/notification tables and safely installs the two-account Auth trigger. It does not delete existing tables or rows. If the earlier V2 migration was already run, this new migration refreshes the trigger with the exact requested error message.

## 2. Deploy Edge Functions
Deploy both `zentro-livekit-token` (existing function, keep your configured LiveKit secrets) and the new `zentro-notify` function. In Supabase → Edge Functions → Secrets, add these yourself if you choose to enable the corresponding providers:
- `RESEND_API_KEY` — Resend email API key.
- `EMAIL_FROM` — sender address verified with Resend.
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` — Web Push VAPID values.
Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions in normal hosted projects. Never put secrets in index.html or GitHub.

The notification function supports authenticated `subscribe`, `unsubscribe`, and `dispatch` actions. Email/push delivery is not active until provider secrets, push subscription registration, and application event dispatch are wired and tested. The SQL stores events/notifications but does not automatically infer every like/comment/share/profile view from legacy tables.

## 3. GitHub Pages files
Upload/replace the contents of `Zentro-main/` into the root of your existing `main` branch (not a nested `Zentro-main` folder). Keep all existing Supabase project settings and other files unless explicitly replaced by this package. Required: `index.html`, `manifest.json`, `service-worker.js`, `icon-192.png`, `icon-512.png`, `.nojekyll`, and `supabase/`. Commit to main. Then GitHub → Actions: confirm the Pages workflow completes successfully; Settings → Pages should show the latest deployment.

## 4. Install flow reality
The install screen invokes the browser's real `beforeinstallprompt` when supported. Chrome decides eligibility and displays its own install confirmation. A website cannot silently install itself or force Chrome to open the standalone app after installation. If no prompt appears, use Chrome ⋮ → Install app/Add to Home screen. The splash is suppressed when launched in standalone mode or after the user chooses browser continuation.

## 5. Signup and anti-bot
The signup wizard has seven data pages plus a final required checkbox page. Full name, username, email, password/confirmation, date of birth, and gender are required; phone and photo are optional. The current frontend forwards the core fields to the existing Supabase Auth flow. Phone number and profile photo are not yet persisted/uploaded by this package. The checkbox is an acknowledgement only, not bot detection; real protection requires Turnstile/hCaptcha with server-side verification. Existing Supabase email confirmation remains controlled by your Auth settings. Draft text fields and current step are saved locally on that device so a refresh can resume; file selection cannot be restored by browsers.

## 6. What is and is not complete
- Additive DB structures for profile views, engagement events, notifications, and push subscriptions are included. Existing app actions are not all automatically instrumented by these new tables yet.
- Web Push delivery code is included, but device permission/subscription registration must be connected to the app and VAPID secrets configured. Email delivery requires Resend and an event dispatcher.
- The existing LiveKit token function and frontend live/call code are retained. Real calls/live depend on valid room rows, permissions, LiveKit credentials, browser camera/mic permissions, and two-device tests.
- The current HTML contains several legacy implementations and appended overrides. This package adds targeted safeguards but is not a claim that every original feed/chat/profile bug has been reproduced and tested on devices.
- GitHub Pages deployment status cannot be changed from this ZIP; verify the Actions run after committing.

## 7. Test checklist
Test with two real accounts on two devices: sign-up confirmation, profile visibility (no email), feed scroll/no duplicates, chat send/receive, audio call, video call, live host/viewer, push permission and lock-screen delivery, email dispatch, page switching pauses media, and install/relaunch standalone. Do not announce calls, push, or email as production-ready until those tests pass.
