// Resolve a scanned/opened Cloud Klepto QR to a person { name, email }.
//
// The QR itself carries no email anymore (see qrPayload.js); the person is
// looked up in klepto_users by @kleptokontact handle or user id. Legacy
// JSON codes already carry name+email and resolve without a lookup.
import { base44 } from "@/api/base44Client";
import { parseKleptoQr } from "@/lib/qrPayload";
import { normalizeHandle, isValidFormat } from "@/lib/kleptokontact";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function resolveQrIdentifier(identifier) {
  const raw = String(identifier || "").trim().replace(/^@+/, "");
  if (!raw) return null;

  let rows = [];
  if (UUID_RE.test(raw)) {
    rows = await base44.entities.User.filter({ id: raw });
  } else {
    const handle = normalizeHandle(raw);
    if (!isValidFormat(handle)) return null;
    rows = await base44.entities.User.filter({ kleptokontact: handle });
  }
  const user = rows && rows[0];
  if (!user || !user.email) return null;
  return { name: user.full_name || user.email, email: String(user.email).toLowerCase().trim() };
}

// Accepts a raw scanned value in either format. Returns { name, email }
// or null when it isn't a Klepto code / the person can't be found.
export async function resolveScannedQr(rawValue) {
  const parsed = parseKleptoQr(rawValue);
  if (!parsed) return null;
  if (parsed.kind === "legacy") {
    return { name: parsed.name || parsed.email, email: parsed.email };
  }
  return resolveQrIdentifier(parsed.identifier);
}
