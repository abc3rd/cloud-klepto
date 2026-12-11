// Cloud Klepto user QR codes.
//
// New format (2026-12-11): a real URL a phone camera can open —
//   https://cloud-klepto.omegaui.com/scan?u=<kleptokontact-or-id>
// No email, name, or other personal data is encoded in the code.
//
// Legacy format (pre-2026-12-11, printed/saved codes still in circulation):
// raw JSON text { id, name, email, kleptokontact }. A phone camera sees the
// email in that text and offers to send mail instead of opening the app,
// which is why generation switched to URLs — but the in-app scanner keeps
// accepting the legacy packet so old codes keep working.

export const KLEPTO_QR_ORIGIN = "https://cloud-klepto.omegaui.com";

// The identifier carried by a user's QR: their @kleptokontact handle when
// they have one (stable, human-readable), else their user id.
export function qrIdentifierForUser(user) {
  if (!user) return "";
  const handle = String(user.kleptokontact || "").trim().replace(/^@+/, "").toLowerCase();
  if (handle) return handle;
  return user.id ? String(user.id) : "";
}

export function buildUserQrUrl(user, origin = KLEPTO_QR_ORIGIN) {
  const identifier = qrIdentifierForUser(user);
  if (!identifier) return "";
  return `${origin}/scan?u=${encodeURIComponent(identifier)}`;
}

// Parse whatever a scanner read. Returns one of:
//   { kind: "url", identifier }          — new URL format
//   { kind: "legacy", id, name, email, kleptokontact }
//   null                                  — not a Cloud Klepto code
export function parseKleptoQr(rawValue) {
  const raw = String(rawValue || "").trim();
  if (!raw) return null;

  // New format: an http(s) URL to /scan?u=<identifier> (any Klepto host —
  // custom domain or the vercel.app alias both count).
  try {
    const url = new URL(raw);
    const kleptoHost =
      url.hostname === "cloud-klepto.omegaui.com" ||
      url.hostname.startsWith("cloud-klepto") && url.hostname.endsWith(".vercel.app");
    if (
      (url.protocol === "https:" || url.protocol === "http:") &&
      kleptoHost &&
      url.pathname.replace(/\/+$/, "") === "/scan"
    ) {
      const identifier = (url.searchParams.get("u") || "").trim().replace(/^@+/, "");
      if (identifier) return { kind: "url", identifier };
    }
  } catch (_) {
    /* not a URL — fall through to the legacy packet */
  }

  // Legacy format: JSON packet with an email.
  try {
    const data = JSON.parse(raw);
    if (data && data.email) {
      return {
        kind: "legacy",
        id: data.id || "",
        name: data.name || "",
        email: String(data.email).toLowerCase().trim(),
        kleptokontact: data.kleptokontact || "",
      };
    }
  } catch (_) {
    /* not a Cloud Klepto code */
  }
  return null;
}
