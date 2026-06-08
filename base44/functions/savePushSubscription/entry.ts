import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { subscription } = await req.json();
  if (!subscription) return Response.json({ error: 'subscription required' }, { status: 400 });

  // Upsert: remove old sub for this user, save new one
  const existing = await base44.asServiceRole.entities.PushSubscription.filter({ user_email: user.email });
  for (const old of existing) {
    await base44.asServiceRole.entities.PushSubscription.delete(old.id);
  }

  await base44.asServiceRole.entities.PushSubscription.create({
    user_email: user.email,
    subscription_json: JSON.stringify(subscription),
  });

  return Response.json({ saved: true });
});