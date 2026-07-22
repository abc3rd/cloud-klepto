import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

// Normalizes two emails into a consistent pair key (alphabetical order)
function pairKey(emailA, emailB) {
  return [emailA, emailB].sort();
}

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { loan_id, item_name, lender_email, lender_name, borrower_email, borrower_name, event_type, event_detail, requires_confirmation } = body;

  if (!loan_id || !event_type || !lender_email || !borrower_email) {
    return Response.json({ error: 'Missing required fields' }, { status: 400 });
  }

  // Caller must be a party to this loan — prevents forged ledger entries for
  // arbitrary pairs of other users.
  const me = String(user.email).toLowerCase();
  if (me !== String(lender_email).toLowerCase() && me !== String(borrower_email).toLowerCase()) {
    return Response.json({ error: 'Forbidden: not a party to this loan' }, { status: 403 });
  }

  const [party_a_email, party_b_email] = pairKey(lender_email, borrower_email);
  const party_a_name = party_a_email === lender_email ? lender_name : borrower_name;
  const party_b_name = party_b_email === lender_email ? lender_name : borrower_name;

  // Initiator auto-confirms their side
  const initiated_by_email = user.email;
  const confirmed_by_a = party_a_email === initiated_by_email;
  const confirmed_by_b = party_b_email === initiated_by_email;

  const entry = await base44.asServiceRole.entities.TradeLedgerEntry.create({
    party_a_email,
    party_b_email,
    party_a_name,
    party_b_name,
    loan_id,
    item_name,
    event_type,
    event_detail: event_detail || '',
    initiated_by_email,
    confirmed_by_a,
    confirmed_by_b,
    requires_confirmation: requires_confirmation || false,
    event_date: new Date().toISOString().split('T')[0],
  });

  return Response.json({ entry });
});