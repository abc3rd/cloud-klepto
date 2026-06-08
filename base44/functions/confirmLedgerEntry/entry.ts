import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { entry_id } = await req.json();
  if (!entry_id) return Response.json({ error: 'entry_id required' }, { status: 400 });

  const entries = await base44.asServiceRole.entities.TradeLedgerEntry.filter({ id: entry_id });
  const entry = entries[0];
  if (!entry) return Response.json({ error: 'Entry not found' }, { status: 404 });

  // Ensure the current user is one of the parties
  if (entry.party_a_email !== user.email && entry.party_b_email !== user.email) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const update = {};
  if (entry.party_a_email === user.email) update.confirmed_by_a = true;
  if (entry.party_b_email === user.email) update.confirmed_by_b = true;

  const updated = await base44.asServiceRole.entities.TradeLedgerEntry.update(entry_id, update);
  return Response.json({ entry: updated });
});