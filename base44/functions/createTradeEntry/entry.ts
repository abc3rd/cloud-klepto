import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { sendPush } from '../../shared/push.ts';

// Server-side trade creation. A trade is a LoanItem with kind = "trade":
// the caller (lender_*) gives item_name, the other person (borrower_*) gives trade_item_name.
// Items only: no amounts are stored or accepted.
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user || !user.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const item_name = String(body.item_name || '').trim();
    const trade_item_name = String(body.trade_item_name || '').trim();
    const other_email = String(body.other_email || '').toLowerCase().trim();
    const other_name = String(body.other_name || '').trim() || other_email;
    const keep_for_good = body.keep_for_good === true;
    const today = new Date().toISOString().split('T')[0];
    const due_date = keep_for_good ? today : String(body.due_date || '');

    if (!item_name || !trade_item_name || !other_email || !due_date) {
      return Response.json({ error: 'Missing required fields' }, { status: 400 });
    }
    if (other_email === String(user.email).toLowerCase()) {
      return Response.json({ error: 'Pick someone other than yourself' }, { status: 400 });
    }

    const lender_name = user.full_name || 'Me';
    const trade = await base44.asServiceRole.entities.LoanItem.create({
      kind: 'trade',
      item_name,
      item_photo: body.item_photo || '',
      trade_item_name,
      trade_item_photo: body.trade_item_photo || '',
      keep_for_good,
      tag: 'other',
      lender_email: user.email,
      lender_name,
      borrower_email: other_email,
      borrower_name: other_name,
      status: keep_for_good ? 'returned' : 'active',
      loan_date: today,
      due_date,
      return_date: keep_for_good ? today : undefined,
      condition_at_loan: 'good',
      notes: String(body.notes || ''),
    });

    const when = keep_for_good ? 'Keep for good' : `Swap back by ${due_date}`;
    try {
      await base44.asServiceRole.integrations.Core.SendEmail({
        to: other_email,
        subject: `Trade from ${lender_name}: "${item_name}" for your "${trade_item_name}"`,
        body: `Hi ${other_name},\n\n${lender_name} logged a trade with you on Cloud Klepto.\n\nThey give: ${item_name}\nYou give: ${trade_item_name}\n${when}\n\nOpen Cloud Klepto to confirm it. Items only, no money involved.\n\nThanks,\nCloud Klepto`,
      });
    } catch (_e) { /* non-blocking */ }

    try {
      await sendPush(
        base44,
        other_email,
        'New trade',
        `${lender_name}: "${item_name}" for your "${trade_item_name}"`,
        `/loan/${trade.id}`,
      );
    } catch (_e) { /* non-blocking */ }

    return Response.json({ loan: trade });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
