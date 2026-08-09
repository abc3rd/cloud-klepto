import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { Webhook } from 'npm:standardwebhooks@1.0.0';

// Receives Polar subscription lifecycle events and syncs User.subscription_tier.
// Requires the POLAR_WEBHOOK_SECRET app secret (set after registering this endpoint's
// URL as a webhook in the Polar dashboard/API — see base44/functions/polarCheckout).
Deno.serve(async (req) => {
  try {
    const secret = Deno.env.get('POLAR_WEBHOOK_SECRET');
    if (!secret) {
      return Response.json({ error: 'POLAR_WEBHOOK_SECRET not configured' }, { status: 500 });
    }

    const rawBody = await req.text();
    const wh = new Webhook(secret);
    let event;
    try {
      event = wh.verify(rawBody, {
        'webhook-id': req.headers.get('webhook-id') ?? '',
        'webhook-timestamp': req.headers.get('webhook-timestamp') ?? '',
        'webhook-signature': req.headers.get('webhook-signature') ?? '',
      });
    } catch (_e) {
      return Response.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const base44 = createClientFromRequest(req);
    const type = event.type;
    const data = event.data || {};
    const email = data.customer?.email || data.customer_email;
    if (!email) {
      return Response.json({ received: true, skipped: 'no customer email' });
    }

    const ACTIVE_EVENTS = new Set(['subscription.active', 'subscription.created', 'subscription.updated']);
    const INACTIVE_EVENTS = new Set(['subscription.canceled', 'subscription.revoked', 'subscription.uncanceled_failed']);

    if (ACTIVE_EVENTS.has(type) && (data.status === 'active' || data.status === 'trialing')) {
      const users = await base44.asServiceRole.entities.User.filter({ email });
      const user = users[0];
      if (user) {
        await base44.asServiceRole.entities.User.update(user.id, {
          subscription_tier: 'premium',
          polar_customer_id: data.customer_id || data.customer?.id || user.polar_customer_id,
          premium_since: user.premium_since || new Date().toISOString(),
        });
      }
    } else if (INACTIVE_EVENTS.has(type) || (type === 'subscription.updated' && ['canceled', 'past_due', 'unpaid'].includes(data.status))) {
      const users = await base44.asServiceRole.entities.User.filter({ email });
      const user = users[0];
      if (user) {
        await base44.asServiceRole.entities.User.update(user.id, { subscription_tier: 'free' });
      }
    }

    return Response.json({ received: true, type });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
