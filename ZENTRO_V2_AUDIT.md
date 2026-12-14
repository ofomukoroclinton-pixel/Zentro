# Zentro V2 source audit and change record

## What was in the supplied ZIP

The supplied archive contained one main `index.html` application, a web app manifest, a push-notification service worker, and two PNG app icons. It did not contain the Supabase database schema/migrations or an existing media-provider server configuration.

The HTML source already contains code for:

- Supabase email/password signup, email confirmation, login, session restore, logout, and password recovery.
- Member profiles, profile photos/cover photos, feed posts, likes, comments, media posts, saved posts, and sharing.
- Discover/member profiles, follows, swipes/matches, inbox/direct messages, attachments, and blocking/reporting.
- Stories, communities and community chat/posts, polls, announcements, privacy settings, data saver, and notification UI.
- A Founder dashboard with aggregate statistics and report/verification queue UI.
- A PWA manifest, install prompt button, service worker registration, and push subscription code.

The source also showed unfinished or incomplete parts:

- `repairZentroFeed()` was declared more than once and multiple startup/navigation paths could request the feed close together.
- Direct messages had a ten-second polling loop while a conversation was open.
- The verification applicant action only inserted a pending row. It did not collect identity evidence, date of birth, or a secure proof file.
- The Founder verification queue displayed only a member ID and approve/reject buttons; it did not show identity evidence or follower count.
- Audio/video call controls displayed a message that a call service was not configured.
- Live audio/video pages were explanatory placeholders, not broadcast rooms.
- The service worker handled push notifications but did not cache an offline app shell.

## Changes made in this V2 source package

1. **Feed loading:** added a shared in-flight load guard and routed the legacy feed repair entry point to the current renderer. Removed one redundant delayed feed repair timer.
2. **Messaging refresh:** disabled the ten-second chat polling timer and added targeted Realtime listeners for the active conversation. The migration adds `direct_messages` to the Supabase Realtime publication.
3. **Identity verification:** replaced the one-click placeholder with a real application form. It collects legal name, DOB, ID type, government ID image/PDF, optional selfie, optional public profile link, and an 18+ declaration.
4. **Verification security:** added a private Storage bucket, RLS policies, server-side age validation, Founder-only review RPCs, paginated Founder review queue, follower counts, zoomable image previews, PDF signed links, request-clearer-evidence decisions, badge approval/revocation, and evidence purge while preserving the review record.
5. **Follower threshold:** the queue explicitly allows manual review below 1,000 followers; there is no automatic 1,000-follower rejection rule.
6. **Email account limit:** added a database trigger to reject a third Auth account for the same normalized email and serialize simultaneous signups.
7. **Founder dashboard:** added a Founder-only aggregate statistics RPC and switched the V2 dashboard to it.
8. **Audio/video calls and live rooms:** replaced placeholder UI with LiveKit-backed one-to-one call and live audio/video room flows. Supabase stores room/call metadata; the Edge Function creates short-lived LiveKit tokens after checking the signed-in user and room participation.
9. **PWA:** strengthened the manifest, added standalone metadata and shortcuts, and updated the service worker to cache the app shell while retaining push notification handling.

## Validation performed on this package

- Parsed the HTML and checked that the new IDs are unique.
- Extracted all inline JavaScript blocks and ran `node --check` against each block.
- Ran `node --check` against `service-worker.js`.
- Parsed `manifest.json` as JSON.
- Reviewed the SQL migration and Edge Function source for the intended policies, roles, token boundaries, and required setup.

## What could not be integration-tested from this ZIP-only environment

- The Supabase SQL migration was not run against the live database; no Supabase database admin session or service-role credentials were supplied.
- The LiveKit Edge Function was not deployed, and no LiveKit URL/API key/API secret were supplied. Live media cannot connect until those steps are completed.
- Calls and live rooms were not tested between two real devices.
- The email cap, RLS policies, private Storage permissions, Founder RPCs, and Realtime subscriptions were not exercised against the live Supabase project.
- The browser install prompt is controlled by Android/browser policy. The PWA can request installation, but a normal website link cannot silently install an app without user confirmation.

The setup guide lists the exact remaining deployment steps and a two-account/two-device test plan. Do not treat this package as production-deployed until those integration tests pass.
- The Edge Function uses Supabase Edge Functions/Deno `npm:` imports. Deno was not available in the local validation environment, so its final module resolution/type check must be confirmed when deploying it in Supabase.
