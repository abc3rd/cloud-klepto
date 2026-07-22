import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import webpush from 'npm:web-push@3.6.7';

async function sendPush(base44, userEmail, title, message, url) {
  const subs = await base44.asServiceRole.entities.PushSubscription.filter({ user_email: userEmail });
  if (subs.length === 0) return;
  const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY');
  const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY');
  const VAPID_EMAIL = Deno.env.get('VAPID_EMAIL') || 'mailto:ucp@syncloudconnect.com';
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return;
  webpush.setVapidDetails(VAPID_EMAIL, VAPID_PUBLIC, VAPID_PRIVATE);
  const payload = JSON.stringify({ title, body: message, url: url || '/', tag: 'reminder' });
  for (const sub of subs) {
    const subscription = JSON.parse(sub.subscription_json);
    await webpush.sendNotification(subscription, payload).catch(() => {});
  }
}

const AUTOMATION_SECRET = "ck_auto_7f3a9e1b2d4c";

Deno.serve(async (req) => {
  try {
    const body = await req.json().catch(() => ({}));
    if (body.args?.secret !== AUTOMATION_SECRET) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const base44 = createClientFromRequest(req);

    const today = new Date();
    const loans = await base44.asServiceRole.entities.LoanItem.filter({ status: 'active' });

    let notified = 0;
    const errors = [];

    for (const loan of loans) {
      if (!loan.due_date) continue;
      const daysLeft = Math.ceil((new Date(loan.due_date) - today) / (1000 * 60 * 60 * 24));

      try {
        // Friendly reminder: fire exactly 2 days before the due date.
        if (daysLeft === 2) {
          await base44.asServiceRole.integrations.Core.SendEmail({
            to: loan.borrower_email,
            subject: `⏰ Friendly Reminder: "${loan.item_name}" is due in 2 days`,
            body: `Hi ${loan.borrower_name},\n\nThis is a friendly reminder that you borrowed "${loan.item_name}" from ${loan.lender_name} and it's due back in 2 days (${loan.due_date}).\n\nPlease plan to return it on time through the Cloud Klepto app.\n\nThanks,\nCloud Klepto`,
          });

          await sendPush(base44, loan.borrower_email, `⏰ Return Reminder`, `"${loan.item_name}" is due back in 2 days`, `/loan/${loan.id}`);
          notified++;
        }

        if (daysLeft < 0) {
          const daysOverdue = Math.abs(daysLeft);
          const lateFeeText = loan.late_fee
            ? `\n\n⚠️ Late Fee: A late fee of $${loan.late_fee.toFixed(2)} was specified for overdue returns. Please settle this with ${loan.lender_name} upon return.`
            : '';

          await base44.asServiceRole.integrations.Core.SendEmail({
            to: loan.borrower_email,
            subject: `🚨 Overdue: "${loan.item_name}" was due ${daysOverdue} day${daysOverdue === 1 ? '' : 's'} ago`,
            body: `Hi ${loan.borrower_name},\n\n"${loan.item_name}" borrowed from ${loan.lender_name} was due on ${loan.due_date} and is now ${daysOverdue} day${daysOverdue === 1 ? '' : 's'} overdue.${lateFeeText}\n\nPlease return the item as soon as possible via the Cloud Klepto app.\n\nThanks,\nCloud Klepto`,
          });
          await sendPush(base44, loan.borrower_email, `🚨 Overdue!`, `"${loan.item_name}" is ${daysOverdue} day${daysOverdue === 1 ? '' : 's'} overdue — please return it`, '/');

          await base44.asServiceRole.integrations.Core.SendEmail({
            to: loan.lender_email,
            subject: `🚨 Overdue Alert: "${loan.item_name}" is overdue`,
            body: `Hi ${loan.lender_name},\n\n"${loan.item_name}" that you lent to ${loan.borrower_name} was due on ${loan.due_date} and has not been returned.${loan.late_fee ? `\n\nNote: You specified a late fee of $${loan.late_fee.toFixed(2)} for overdue returns.` : ''}\n\nYou can request it back or mark it as lost/stolen in the Cloud Klepto app.\n\nThanks,\nCloud Klepto`,
          });
          await sendPush(base44, loan.lender_email, `🚨 Overdue Alert`, `"${loan.item_name}" lent to ${loan.borrower_name} is ${daysOverdue} day${daysOverdue === 1 ? '' : 's'} overdue`, '/');

          notified++;
        }
      } catch (loanErr) {
        errors.push({ loan_id: loan.id, error: loanErr.message });
      }
    }

    return Response.json({ notified, total: loans.length, errors });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});