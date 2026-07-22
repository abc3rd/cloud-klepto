import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import webpush from 'npm:web-push@3.6.7';

async function sendPush(base44, userEmail, title, message, url) {
  const subs = await base44.asServiceRole.entities.PushSubscription.filter({ user_email: userEmail });
  if (subs.length === 0) return false;
  const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY');
  const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY');
  const VAPID_EMAIL = Deno.env.get('VAPID_EMAIL') || 'mailto:ucp@syncloudconnect.com';
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return false;
  webpush.setVapidDetails(VAPID_EMAIL, VAPID_PUBLIC, VAPID_PRIVATE);
  const payload = JSON.stringify({ title, body: message, url: url || '/', tag: 'loan' });
  for (const sub of subs) {
    const subscription = JSON.parse(sub.subscription_json);
    await webpush.sendNotification(subscription, payload).catch(() => {});
  }
  return true;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const loan_id = body?.loan_id;
    if (!loan_id) {
      return Response.json({ error: 'loan_id is required' }, { status: 400 });
    }

    const loans = await base44.asServiceRole.entities.LoanItem.filter({ id: loan_id });
    const loan = loans[0];
    if (!loan) {
      return Response.json({ error: 'Loan not found' }, { status: 404 });
    }

    const lateFeeLine = loan.late_fee
      ? `\n\nLate Fee: A late fee of $${Number(loan.late_fee).toFixed(2)} applies if the item is returned after the due date.`
      : '';
    const notesLine = loan.notes ? `\n\nNotes / Terms: ${loan.notes}` : '';

    let email_sent = false;
    let email_error = null;
    try {
      await base44.asServiceRole.integrations.Core.SendEmail({
        to: loan.borrower_email,
        subject: `Loan Receipt: "${loan.item_name}" from ${loan.lender_name}`,
        body: `Hi ${loan.borrower_name},

This is your official loan receipt from Cloud Klepto.

Item: ${loan.item_name}
Lender: ${loan.lender_name}
Loaned on: ${loan.loan_date}
Due back: ${loan.due_date}${notesLine}${lateFeeLine}

This record serves as proof that ${loan.lender_name} lent you "${loan.item_name}" on ${loan.loan_date}, agreed to be returned by ${loan.due_date}. Please coordinate the return through the Cloud Klepto app.

Thanks,
Cloud Klepto`,
      });
      email_sent = true;
    } catch (e) {
      email_error = e.message;
    }

    // Push silently no-ops if the borrower has no PushSubscription (e.g. not an app user yet).
    const push_attempted = await sendPush(
      base44,
      loan.borrower_email,
      'You borrowed something',
      `"${loan.item_name}" from ${loan.lender_name} — due ${loan.due_date}`,
      `/loan/${loan.id}`,
    );

    return Response.json({ success: true, email_sent, email_error, push_attempted });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});