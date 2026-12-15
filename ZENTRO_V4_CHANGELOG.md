# Zentro V4 package notes

This bundle is based on the supplied Zentro V3 source. It retains existing V2 app code, Founder/verification/LiveKit migration and functions, and adds an additive engagement/notifications migration.

## Signup changes
- Seven data pages plus a final required acknowledgement page.
- Required validation for name, username, email, password/confirmation, DOB and gender. Phone and photo are optional.
- Draft text/current step persist in localStorage on the same device. Browser security prevents restoring a selected photo after reload.
- Supabase Auth trigger limits normalized email to two accounts, with advisory lock for concurrent signups and the exact requested error message.

## Important limitations
- Checkbox is not CAPTCHA.
- Phone and photo are collected but not persisted/uploaded.
- The notification Edge Function supports subscription and explicit dispatch; legacy likes/comments/shares/profile views are not all automatically wired to create and dispatch notifications.
- Push requires VAPID keys, permission, subscription registration, and provider/device testing. Email requires Resend configuration and event dispatch.
- PWA install is browser-mediated; it cannot force installation or force Chrome to launch the standalone app.
- Calls/live/video/feed/chat changes are inherited from supplied V3 source and have not been device-tested in this build environment.
