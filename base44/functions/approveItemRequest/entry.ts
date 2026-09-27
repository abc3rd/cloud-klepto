import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { waitUntil } from 'base44:runtime';
import { isPremium } from '../../shared/premium.ts';
import { sendPush } from '../../shared/push.ts';

const FREE_TIER_ACTIVE_LOAN_CAP = 3;
const ACTIVE_LOAN_STATUSES = ['active', 'overdue', 'requested_back', 'return_pending'];

const norm = (s) => String(s || '').toLowerCase().trim();

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user || !user.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { request_id, action } = body;
    if (!request_id || !['approve', 'decline', 'cancel'].includes(action)) {
      return Response.json({ error: 'request_id and action (approve|decline|cancel) required' }, { status: 400 });
    }

    const requests = await base44.asServiceRole.entities.ItemRequest.filter({ id: request_id });
    const request = requests[0];
    if (!request) return Response.json({ error: 'Request not found' }, { status: 404 });

    const callerEmail = norm(user.email);

    if (action === 'cancel') {
      if (norm(request.requester_email) !== callerEmail) {
        return Response.json({ error: 'Only the requester can cancel' }, { status: 403 });
      }
      if (request.status !== 'pending') {
        return Response.json({ error: 'Request is no longer pending' }, { status: 400 });
      }
      await base44.asServiceRole.entities.ItemRequest.update(request_id, { status: 'cancelled' });
      return Response.json({ status: 'cancelled' });
    }

    // approve / decline — caller must be the lender
    if (norm(request.lender_email) !== callerEmail) {
      return Response.json({ error: 'Only the lender can approve or decline' }, { status: 403 });
    }
    if (request.status !== 'pending') {
      return Response.json({ error: 'Request is no longer pending' }, { status: 400 });
    }

    if (action === 'decline') {
      await base44.asServiceRole.entities.ItemRequest.update(request_id, { status: 'declined' });
      return Response.json({ status: 'declined' });
    }

    // approve — create the loan
    if (!await isPremium(base44, user.email)) {
      const myLoans = await base44.asServiceRole.entities.LoanItem.filter({ lender_email: user.email });
      const activeCount = myLoans.filter((l) => ACTIVE_LOAN_STATUSES.includes(l.status)).length;
      if (activeCount >= FREE_TIER_ACTIVE_LOAN_CAP) {
        return Response.json({
          error: 'upgrade_required',
          message: `Free plan is capped at ${FREE_TIER_ACTIVE_LOAN_CAP} active loans. Upgrade to Cloud Klepto Premium for unlimited loans.`,
          active_count: activeCount,
          cap: FREE_TIER_ACTIVE_LOAN_CAP,
        }, { status: 402 });
      }
    }

    const today = new Date().toISOString().split('T')[0];
    const lender_email = norm(user.email);
    const lender_name = user.full_name || 'Me';
    const borrower_email = norm(request.requester_email);
    const borrower_name = request.requester_name || 'Borrower';

    const loan = await base44.asServiceRole.entities.LoanItem.create({
      item_name: request.item_name,
      item_description: request.item_description || '',
      lender_email,
      lender_name,
      borrower_email,
      borrower_name,
      status: 'active',
      loan_date: today,
      due_date: request.requested_to_date,
      notes: request.message || '',
      condition_at_loan: 'good',
    });

    await base44.asServiceRole.entities.ItemRequest.update(request_id, { status: 'approved' });

    // Record a loan_created ledger entry — lender side confirmed, borrower must acknowledge.
    const [party_a_email, party_b_email] = [lender_email, borrower_email].sort();
    const party_a_name = party_a_email === lender_email ? lender_name : borrower_name;
    const party_b_name = party_b_email === lender_email ? lender_name : borrower_name;
    await base44.asServiceRole.entities.TradeLedgerEntry.create({
      party_a_email,
      party_b_email,
      party_a_name,
      party_b_name,
      loan_id: loan.id,
      item_name: loan.item_name,
      event_type: 'loan_created',
      event_detail: `Loaned due ${loan.due_date}${loan.notes ? ` · ${loan.notes}` : ''}`,
      initiated_by_email: lender_email,
      confirmed_by_a: party_a_email === lender_email,
      confirmed_by_b: party_b_email === lender_email,
      requires_confirmation: true,
      event_date: today,
    });

    // Notify the requester (email + push) — non-blocking.
    waitUntil((async () => {
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: borrower_email,
          subject: `Your request was approved: "${loan.item_name}"`,
          body: `Hi ${borrower_name},\n\n${lender_name} approved your request to borrow "${loan.item_name}". It's due back on ${loan.due_date}.\n\nOpen Cloud Klepto to view the loan.\n\nThanks,\nCloud Klepto`,
        });
      } catch (_e) { /* non-blocking */ }
      await sendPush(base44, borrower_email, 'Request approved', `"${loan.item_name}" — due ${loan.due_date}`, `/loan/${loan.id}`);
    })());

    return Response.json({ loan, status: 'approved' });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});