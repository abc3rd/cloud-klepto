import { base44 } from "@/api/base44Client";

// Public VAPID key (safe to ship in the app — the private half lives only in the
// VAPID_PRIVATE_KEY app secret). An env var, if set, takes precedence.
export const VAPID_PUBLIC_KEY =
  import.meta.env.VITE_VAPID_PUBLIC_KEY ||
  "BBKARJBhyyajmJyG2Vt6n8oYqKImPpWm8nBpokSF_mAJbzRyAGs113LUiaTc2eoUkhvJ1SEdcwx_hrUw00wVmaA";

export function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return new Uint8Array([...rawData].map((c) => c.charCodeAt(0)));
}

export function pushSupported() {
  return typeof window !== "undefined" &&
    "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
}

// "unsupported" | "denied" | "prompt" | "granted"
export function pushPermission() {
  if (!pushSupported()) return "unsupported";
  return Notification.permission === "default" ? "prompt" : Notification.permission;
}

function sameKey(sub) {
  try {
    const current = sub?.options?.applicationServerKey;
    if (!current) return true; // browser doesn't expose it — assume OK
    const a = new Uint8Array(current);
    const b = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
    return a.length === b.length && a.every((v, i) => v === b[i]);
  } catch {
    return true;
  }
}

// Make sure THIS device is subscribed with the current key and saved to the
// signed-in account. Safe to call on every launch. Returns true when saved.
export async function ensurePushSubscription() {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub)) {
    // Subscribed with an old key — pushes would be rejected. Re-subscribe.
    await sub.unsubscribe().catch(() => {});
    sub = null;
  }
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
  }
  await base44.functions.invoke("savePushSubscription", { subscription: sub.toJSON() });
  return true;
}

// Ask for permission (must be called from a tap), then subscribe + save.
export async function enablePush() {
  if (!pushSupported()) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "prompt";
  await ensurePushSubscription();
  return "granted";
}
