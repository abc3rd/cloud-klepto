import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import webpush from 'npm:web-push@3.6.7';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY');
  const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY');
  const VAPID_EMAIL = Deno.env.get('VAPID_EMAIL') || 'mailto:admin@cloudklepto.app';

  if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
    return Response.json({ error: 'VAPID keys not configured' }, { status: 500 });
  }

  webpush.setVapidDetails(VAPID_EMAIL, VAPID_PUBLIC, VAPID_PRIVATE);

  const body = await req.json();
  const { user_email, title, message, url, tag } = body;

  if (!user_email || !title) {
    return Response.json({ error: 'user_email and title are required' }, { status: 400 });
  }

  const subs = await base44.asServiceRole.entities.PushSubscription.filter({ user_email });
  if (subs.length === 0) return Response.json({ sent: false, reason: 'no subscription found' });

  const payload = JSON.stringify({ title, body: message || '', url: url || '/', tag: tag || 'cloudklepto' });

  let sent = 0;
  for (const sub of subs) {
    const subscription = JSON.parse(sub.subscription_json);
    await webpush.sendNotification(subscription, payload);
    sent++;
  }

  return Response.json({ sent });
});