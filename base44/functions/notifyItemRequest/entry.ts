import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { sendPush } from '../../shared/push.ts';

// Notifies the lender (email + push) that a new borrow request was created.
// Called non-blocking from the RequestItem page after a request is created.
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const request_id = body?.request_id;
    if (!request_id) {
      return Response.json({ error: 'request_id required' }, { status: 400 });
    }

    const requests = await base44.asServiceRole.entities.ItemRequest.filter({ id: request_id });
    const request = requests[0];
    if (!request) return Response.json({ error: 'Request not found' }, { status: 404 });

    let email_sent = false;
    let email_error = null;
    try {
      await base44.asServiceRole.integrations.Core.SendEmail({
        to: request.lender_email,
        subject: `New borrow request: "${request.item_name}"`,
        body: `Hi ${request.lender_name},\n\n${request.requester_name} wants to borrow "${request.item_name}" from ${request.requested_from_date} to ${request.requested_to_date}.${request.message ? `\n\nMessage: ${request.message}` : ''}\n\nOpen Cloud Klepto to approve or decline this request.\n\nThanks,\nCloud Klepto`,
      });
      email_sent = true;
    } catch (e) {
      email_error = e.message;
    }

    const push_attempted = await sendPush(
      base44,
      request.lender_email,
      'New borrow request',
      `${request.requester_name} wants to borrow "${request.item_name}"`,
      '/request',
    );

    return Response.json({ success: true, email_sent, email_error, push_attempted });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});