import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import webpush from 'npm:web-push@3.6.7';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  // Authentication: only logged-in users may dispatch push notifications.
  const caller = await base44.auth.me();
  if (!caller || !caller.email) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY');
  const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY');
  const VAPID_EMAIL = Deno.env.get('VAPID_EMAIL') || 'mailto:ucp@syncloudconnect.com';

  if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
    return Response.json({ error: 'VAPID keys not configured' }, { status: 500 });
  }

  webpush.setVapidDetails(VAPID_EMAIL, VAPID_PUBLIC, VAPID_PRIVATE);

  const body = await req.json();
  const { user_email, title, message, url, tag } = body;

  if (!user_email || !title) {
    return Response.json({ error: 'user_email and title are required' }, { status: 400 });
  }

  const targetEmail = String(user_email).toLowerCase().trim();
  const callerEmail = String(caller.email).toLowerCase().trim();

  // Authorization: caller may only notify themselves or a party they share an
  // active (non-returned) loan contract with, preventing spoofed notifications
  // to arbitrary users.
  if (targetEmail !== callerEmail) {
    const sharedLoans = await base44.asServiceRole.entities.LoanItem.filter({
      $or: [
        { lender_email: callerEmail, borrower_email: targetEmail },
        { borrower_email: callerEmail, lender_email: targetEmail },
      ],
      status: { $in: ['active', 'return_pending', 'requested_back'] },
    });
    if (sharedLoans.length === 0) {
      return Response.json({ error: 'Forbidden: no active loan with this user' }, { status: 403 });
    }
  }

  const subs = await base44.asServiceRole.entities.PushSubscription.filter({ user_email: targetEmail });
  if (subs.length === 0) return Response.json({ sent: false, reason: 'no subscription found' });

  const payload = JSON.stringify({ title, body: message || '', url: url || '/', tag: tag || 'cloudklepto' });

  let sent = 0;
  for (const sub of subs) {
    try {
      const subscription = JSON.parse(sub.subscription_json);
      await webpush.sendNotification(subscription, payload);
      sent++;
    } catch (err) {
      const status = err?.statusCode || err?.response?.status;
      if (status === 404 || status === 410) {
        try { await base44.asServiceRole.entities.PushSubscription.delete(sub.id); } catch (_e) {}
      }
    }
  }

  return Response.json({ sent });
});