import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const FORMAT = /^[a-z0-9_]{3,20}$/;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));

    // Mode 1 — resolve a single handle to a user record (for @handle lookup in requests).
    const rawHandle = (body?.handle ?? '').toString();
    const handle = rawHandle.trim().replace(/^@+/, '').toLowerCase();
    if (handle) {
      if (!FORMAT.test(handle)) {
        return Response.json({ user: null });
      }
      const users = await base44.asServiceRole.entities.User.filter({ kleptokontact: handle });
      const u = users[0];
      return Response.json({
        user: u ? {
          id: u.id,
          full_name: u.full_name,
          email: u.email,
          kleptokontact: u.kleptokontact,
        } : null,
      });
    }

    // Mode 2 — resolve a list of emails to { kleptokontact, full_name } (for UI display).
    const emails = Array.isArray(body?.emails) ? body.emails.filter(Boolean) : [];
    if (!emails.length) {
      return Response.json({ map: {} });
    }
    const map = {};
    for (const email of emails) {
      const users = await base44.asServiceRole.entities.User.filter({ email });
      const u = users[0];
      if (u) {
        map[email] = { kleptokontact: u.kleptokontact || null, full_name: u.full_name || null };
      }
    }
    return Response.json({ map });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
});