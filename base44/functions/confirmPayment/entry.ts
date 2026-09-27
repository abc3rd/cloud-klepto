import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

const norm = (s) => String(s || '').toLowerCase().trim();

// Only the payee can confirm a payment. Either party can mark it disputed.
// All LeasePayment status changes go through here (entity update RLS is false).
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user || !user.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { payment_id, status } = body;
    if (!payment_id) {
      return Response.json({ error: 'payment_id required' }, { status: 400 });
    }
    if (!['confirmed', 'disputed'].includes(status)) {
      return Response.json({ error: 'status must be confirmed or disputed' }, { status: 400 });
    }

    const payments = await base44.asServiceRole.entities.LeasePayment.filter({ id: payment_id });
    const payment = payments[0];
    if (!payment) return Response.json({ error: 'Payment not found' }, { status: 404 });

    const callerEmail = norm(user.email);
    const isPayee = norm(payment.payee_email) === callerEmail;
    const isPayer = norm(payment.payer_email) === callerEmail;
    if (!isPayee && !isPayer) {
      return Response.json({ error: 'Forbidden: not a party to this payment' }, { status: 403 });
    }

    if (status === 'confirmed' && !isPayee) {
      return Response.json({ error: 'Only the payee can confirm a payment' }, { status: 403 });
    }

    const update = { status };
    if (status === 'confirmed') {
      update.paid_date = new Date().toISOString().split('T')[0];
    }

    const updated = await base44.asServiceRole.entities.LeasePayment.update(payment_id, update);
    return Response.json({ payment: updated });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});