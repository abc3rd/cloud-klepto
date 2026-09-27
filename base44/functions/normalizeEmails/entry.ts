import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// One-time admin maintenance: lowercases + trims every email field across the
// lending entities so historical records match the normalized form used going
// forward. Run once after deploying the normalization changes.
const EMAIL_FIELDS = {
  LoanItem: ['lender_email', 'borrower_email'],
  ItemRequest: ['requester_email', 'lender_email'],
  TradeLedgerEntry: ['party_a_email', 'party_b_email', 'initiated_by_email'],
  LeasePayment: ['payer_email', 'payee_email'],
  BorrowerRating: ['lender_email', 'borrower_email'],
};

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Admin only' }, { status: 403 });
    }

    const summary = {};
    for (const [entity, fields] of Object.entries(EMAIL_FIELDS)) {
      const records = await base44.asServiceRole.entities[entity].list('-created_date', 500);
      let fixed = 0;
      for (const r of records) {
        const update = {};
        let changed = false;
        for (const f of fields) {
          if (r[f] != null && r[f] !== '') {
            const normalized = String(r[f]).toLowerCase().trim();
            if (r[f] !== normalized) {
              update[f] = normalized;
              changed = true;
            }
          }
        }
        if (changed) {
          await base44.asServiceRole.entities[entity].update(r.id, update);
          fixed++;
        }
      }
      summary[entity] = { total: records.length, fixed };
    }
    return Response.json(summary);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});