import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Only authenticated app users may trigger an invitation.
    const caller = await base44.auth.me();
    if (!caller || !caller.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const email = String(body?.email || '').toLowerCase().trim();
    const role = body?.role === 'admin' ? 'admin' : 'user';
    if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return Response.json({ error: 'A valid email is required' }, { status: 400 });
    }

    // Don't invite yourself.
    if (email === String(caller.email).toLowerCase().trim()) {
      return Response.json({ invited: false, reason: 'self' });
    }

    // Check whether the invitee already has an account (service-role bypasses User RLS).
    const existing = await base44.asServiceRole.entities.User.filter({ email });
    if (existing.length > 0) {
      return Response.json({ invited: false, already_registered: true });
    }

    // Send the platform invitation email + create the pending user account.
    await base44.users.inviteUser(email, role);

    return Response.json({ invited: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});