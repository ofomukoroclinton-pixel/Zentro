
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }

  if (req.method !== 'POST') {
    return reply(405, { error: 'POST required' });
  }

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const auth = req.headers.get('Authorization') || '';

    if (!auth.startsWith('Bearer ')) {
      return reply(401, { error: 'Sign in required' });
    }

    const userClient = createClient(url, anon, {
      global: { headers: { Authorization: auth } },
    });

    const {
      data: { user },
      error,
    } = await userClient.auth.getUser();

    if (error || !user) {
      return reply(401, { error: 'Invalid session' });
    }

    const admin = createClient(url, service, {
      auth: { persistSession: false },
    });

    const body = await req.json();
    const action = String(body.action || '');

    if (action === 'subscribe') {
      const s = body.subscription;

      if (!s?.endpoint || !s?.keys?.p256dh || !s?.keys?.auth) {
        return reply(400, { error: 'Invalid push subscription' });
      }

      const { error: e } = await admin
        .from('zentro_push_subscriptions')
        .upsert(
          {
            user_id: user.id,
            endpoint: s.endpoint,
            p256dh: s.keys.p256dh,
            auth: s.keys.auth,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'endpoint' },
        );

      if (e) throw e;

      return reply(200, { ok: true });
    }

    if (action === 'unsubscribe') {
      const endpoint = String(body.endpoint || '');

      const { error: e } = await admin
        .from('zentro_push_subscriptions')
        .delete()
        .eq('user_id', user.id)
        .eq('endpoint', endpoint);

      if (e) throw e;

      return reply(200, { ok: true });
    }

    if (action === 'dispatch') {
      const id = String(body.notification_id || '');

      const { data: n, error: e } = await admin
        .from('zentro_notifications')
        .select('*')
        .eq('id', id)
        .eq('recipient_id', user.id)
        .maybeSingle();

      if (e) throw e;

      if (!n) {
        return reply(404, {
          error: 'Notification not found for this account',
        });
      }

      let pushCount = 0;
      let emailSent = false;

      const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY');
      const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY');
      const vapidSubject =
        Deno.env.get('VAPID_SUBJECT') || 'mailto:support@zentro.app';

      if (vapidPublic && vapidPrivate) {
        webpush.setVapidDetails(
          vapidSubject,
          vapidPublic,
          vapidPrivate,
        );

        const { data: subs } = await admin
          .from('zentro_push_subscriptions')
          .select('*')
          .eq('user_id', user.id);

        for (const s of subs || []) {
          try {
            await webpush.sendNotification(
              {
                endpoint: s.endpoint,
                keys: {
                  p256dh: s.p256dh,
                  auth: s.auth,
                },
              },
              JSON.stringify({
                id: n.id,
                title: n.title,
                body: n.body,
                url: n.target_url,
              }),
            );

            pushCount++;
          } catch (err) {
            const status = (err as { statusCode?: number }).statusCode;

            if (status === 404 || status === 410) {
              await admin
                .from('zentro_push_subscriptions')
                .delete()
                .eq('id', s.id);
            }
          }
        }

        if (pushCount) {
          await admin
            .from('zentro_notifications')
            .update({ push_sent_at: new Date().toISOString() })
            .eq('id', n.id);
        }
      }

      const resend = Deno.env.get('RESEND_API_KEY');

      const { data: profile } = await admin
        .from('profiles')
        .select('email')
        .eq('id', user.id)
        .maybeSingle();

      const email = user.email || profile?.email;

      if (resend && email) {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resend}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from:
              Deno.env.get('EMAIL_FROM') ||
              'Zentro <notifications@resend.dev>',
            to: [email],
            subject: n.title,
            html: `<p>${String(n.body).replace(/[&<>]/g, (c) =>
              ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!
            )}</p><p><a href="${new URL(
              n.target_url,
              'https://example.invalid',
            ).href}">Open Zentro</a></p>`,
          }),
        });

        emailSent = response.ok;

        if (emailSent) {
          await admin
            .from('zentro_notifications')
            .update({ email_sent_at: new Date().toISOString() })
            .eq('id', n.id);
        }
      }

      return reply(200, {
        ok: true,
        push_delivered: pushCount,
        email_sent: emailSent,
        notes:
          'Dispatch runs only when explicitly invoked; application event producers must call it.',
      });
    }

    return reply(400, { error: 'Unknown action' });
  } catch (e) {
    console.error(e);

    return reply(500, {
      error:
        e instanceof Error
          ? e.message
          : 'Notification service failed',
    });
  }
});
