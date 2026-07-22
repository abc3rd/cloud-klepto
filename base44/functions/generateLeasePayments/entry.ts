import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import webpush from 'npm:web-push@3.6.7';

async function sendPush(base44, userEmail, title, message, url) {
  const subs = await base44.asServiceRole.entities.PushSubscription.filter({ user_email: userEmail });
  if (subs.length === 0) return;
  const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY');
  const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY');
  const VAPID_EMAIL = Deno.env.get('VAPID_EMAIL') || 'mailto:ucp@syncloudconnect.com';
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return;
  webpush.setVapidDetails(VAPID_EMAIL, VAPID_PUBLIC, VAPID_PRIVATE);
  const payload = JSON.stringify({ title, body: message, url: url || '/', tag: 'lease' });
  for (const sub of subs) {
    const subscription = JSON.parse(sub.subscription_json);
    await webpush.sendNotification(subscription, payload).catch(() => {});
  }
}

function addInterval(dateStr, frequency) {
  const d = new Date(dateStr);
  if (frequency === 'lease_weekly') {
    d.setDate(d.getDate() + 7);
  } else {
    d.setMonth(d.getMonth() + 1);
  }
  return d.toISOString().split('T')[0];
}

const AUTOMATION_SECRET = "ck_auto_7f3a9e1b2d4c";

Deno.serve(async (req) => {
  try {
    const body = await req.json().catch(() => ({}));
    if (body.args?.secret !== AUTOMATION_SECRET) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const base44 = createClientFromRequest(req);

    const today = new Date().toISOString().split('T')[0];

    // Active loans that have been converted to a recurring lease
    const leases = await base44.asServiceRole.entities.LoanItem.filter({
      status: 'active',
      is_lease: true,
    });

    let created = 0;
    const errors = [];

    for (const lease of leases) {
      try {
        if (!lease.lease_frequency || lease.lease_amount == null) continue;

        const payments = await base44.asServiceRole.entities.LeasePayment.filter({ loan_id: lease.id });
        const leasePayments = payments
          .filter((p) => p.payment_type === 'lease_weekly' || p.payment_type === 'lease_monthly')
          .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''));

        if (leasePayments.length === 0) continue;

        const latest = leasePayments[leasePayments.length - 1];
        if (!latest.due_date) continue;

        // Only generate the next payment once the latest one is past due
        if (latest.due_date >= today) continue;

        const nextDue = addInterval(latest.due_date, lease.lease_frequency);

        await base44.asServiceRole.entities.LeasePayment.create({
          loan_id: lease.id,
          payer_email: lease.borrower_email,
          payer_name: lease.borrower_name,
          payee_email: lease.lender_email,
          payee_name: lease.lender_name,
          item_name: lease.item_name,
          amount: lease.lease_amount,
          payment_type: lease.lease_frequency,
          payment_method: latest.payment_method || 'cash',
          status: 'pending',
          due_date: nextDue,
        });

        await base44.asServiceRole.integrations.Core.SendEmail({
          to: lease.borrower_email,
          subject: `Lease payment due: "${lease.item_name}"`,
          body: `Hi ${lease.borrower_name},\n\nYour lease payment of $${lease.lease_amount.toFixed(2)} for "${lease.item_name}" (from ${lease.lender_name}) is now due (${nextDue}).\n\nPlease settle via your agreed method.\n\nThanks,\nCloud Klepto`,
        });

        await sendPush(base44, lease.borrower_email, `Lease Payment Due`, `$${lease.lease_amount.toFixed(2)} for "${lease.item_name}" due ${nextDue}`, `/loan/${lease.id}`);

        created++;
      } catch (leaseErr) {
        errors.push({ loan_id: lease.id, error: leaseErr.message });
      }
    }

    return Response.json({ created, total: leases.length, errors });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});