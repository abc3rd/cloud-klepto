import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

// Reserved handles — users cannot claim these (case-insensitive; matches stored-lowercase form).
const RESERVED = new Set([
  'admin', 'administrator', 'support', 'cloudklepto', 'klepto', 'help', 'api',
  'root', 'system', 'mod', 'moderator', 'staff', 'team', 'official', 'settings',
  'login', 'register', 'welcome', 'home', 'dashboard', 'about', 'contact',
  'privacy', 'terms', 'null', 'undefined', 'me', 'you', 'all', 'new'
]);

const FORMAT = /^[a-z0-9_]{3,20}$/;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const raw = (body?.handle ?? '').toString();
    // Normalize: trim, strip any leading @, lowercase — handles are stored lowercase.
    const handle = raw.trim().replace(/^@+/, '').toLowerCase();

    if (!handle) {
      return Response.json({ valid: false, available: false, reason: 'empty' });
    }
    if (!FORMAT.test(handle)) {
      return Response.json({ valid: false, available: false, reason: 'format' });
    }
    if (RESERVED.has(handle)) {
      return Response.json({ valid: true, available: false, reason: 'reserved' });
    }

    // Case-insensitive uniqueness is guaranteed because we store handles lowercased,
    // so an exact-match filter catches JohnD and johnd as the same record.
    const existing = await base44.asServiceRole.entities.User.filter({ kleptokontact: handle });
    if (existing.length > 0) {
      return Response.json({ valid: true, available: false, reason: 'taken' });
    }

    return Response.json({ valid: true, available: true, reason: 'available' });
  } catch (e) {
    return Response.json({ valid: false, available: false, reason: 'error', error: e.message }, { status: 500 });
  }
});