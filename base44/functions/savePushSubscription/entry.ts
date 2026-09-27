import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

const norm = (s) => String(s || '').toLowerCase().trim();

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user || !user.email) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));

    // Delete mode: remove the subscription matching this device's endpoint (used on logout).
    if (body.action === 'delete') {
      const endpoint = String(body.endpoint || '');
      if (!endpoint) return Response.json({ error: 'endpoint required' }, { status: 400 });
      const existing = await base44.asServiceRole.entities.PushSubscription.filter({
        user_email: norm(user.email),
        endpoint,
      });
      for (const sub of existing) {
        await base44.asServiceRole.entities.PushSubscription.delete(sub.id);
      }
      return Response.json({ deleted: existing.length });
    }

    // Save mode: upsert by endpoint so re-subscribing the same device doesn't
    // create duplicate rows.
    const { subscription } = body;
    if (!subscription) return Response.json({ error: 'subscription required' }, { status: 400 });

    const endpoint = subscription.endpoint || '';
    const existing = await base44.asServiceRole.entities.PushSubscription.filter({
      user_email: norm(user.email),
      endpoint,
    });
    for (const old of existing) {
      await base44.asServiceRole.entities.PushSubscription.delete(old.id);
    }

    await base44.asServiceRole.entities.PushSubscription.create({
      user_email: norm(user.email),
      subscription_json: JSON.stringify(subscription),
      endpoint,
    });

    return Response.json({ saved: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});