import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { isPremium } from '../../shared/premium.ts';

// Free-tier cap: Cloud Klepto Premium ($4.99/mo or $29.99/yr via Polar) removes this.
const FREE_TIER_ACTIVE_LOAN_CAP = 3;
const ACTIVE_LOAN_STATUSES = ['active', 'overdue', 'requested_back', 'return_pending'];

// Server-side loan creation: the lender's identity is taken from the
// authenticated session, never from the client payload, so a caller cannot
// forge lender_name/lender_email on a loan record.
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user || !user.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));

    const item_name = body.item_name;
    const borrower_email = String(body.borrower_email).toLowerCase().trim();
    const borrower_name = body.borrower_name;
    const due_date = body.due_date;
    if (!item_name || !borrower_email || !borrower_name || !due_date) {
      return Response.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Enforce the free-tier active-loan cap server-side (client-side checks alone
    // could be bypassed). Premium users skip this entirely.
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

    // Authoritative lender identity — any client-supplied lender_* is ignored.
    const lender_email = user.email;
    const lender_name = user.full_name || 'Me';
    const today = new Date().toISOString().split('T')[0];

    const loan = await base44.asServiceRole.entities.LoanItem.create({
      item_name,
      item_description: body.item_description || '',
      item_photo: body.item_photo || '',
      tag: body.tag || 'other',
      lender_email,
      lender_name,
      borrower_email,
      borrower_name,
      status: 'active',
      loan_date: today,
      due_date,
      condition_at_loan: body.condition_at_loan || 'good',
      notes: body.notes || '',
      late_fee: body.late_fee != null && body.late_fee !== '' ? Number(body.late_fee) : undefined,
    });

    return Response.json({ loan });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});