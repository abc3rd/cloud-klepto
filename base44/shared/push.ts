import webpush from 'npm:web-push@3.6.7';

// Shared web-push sender. Sends a push to every subscription for a user and
// deletes any subscription that returns 404/410 (expired / unsubscribed).
export async function sendPush(base44, userEmail, title, message, url) {
  const email = String(userEmail || '').toLowerCase().trim();
  const subs = await base44.asServiceRole.entities.PushSubscription.filter({ user_email: email });
  if (subs.length === 0) return false;
  const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY');
  const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY');
  const VAPID_EMAIL = Deno.env.get('VAPID_EMAIL') || 'mailto:ucp@syncloudconnect.com';
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return false;
  webpush.setVapidDetails(VAPID_EMAIL, VAPID_PUBLIC, VAPID_PRIVATE);
  const payload = JSON.stringify({ title, body: message, url: url || '/', tag: 'cloudklepto' });
  for (const sub of subs) {
    try {
      const subscription = JSON.parse(sub.subscription_json);
      await webpush.sendNotification(subscription, payload);
    } catch (err) {
      const status = err?.statusCode || err?.response?.status;
      // 404 / 410 = subscription no longer valid — remove it so we stop retrying.
      if (status === 404 || status === 410) {
        try { await base44.asServiceRole.entities.PushSubscription.delete(sub.id); } catch (_e) {}
      }
    }
  }
  return true;
}