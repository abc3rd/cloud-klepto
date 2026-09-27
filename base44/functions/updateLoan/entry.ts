import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

const norm = (s) => String(s || '').toLowerCase().trim();

// Fields no one can ever change through this function.
const IMMUTABLE = new Set([
  'lender_email', 'borrower_email', 'lender_name', 'borrower_name', 'loan_date',
]);

// Either party may edit tracker fields.
const TRACKER_FIELDS = ['tracker_type', 'tracker_url', 'tracker_location'];

// Borrower may set these (only when submitting a return).
const BORROWER_FIELDS = ['return_photo', 'condition_at_return', 'return_date'];

// Lender may edit these freely.
const LENDER_FIELDS = [
  'due_date', 'late_fee', 'notes', 'item_name', 'item_description', 'item_photo',
  'tag', 'condition_at_loan', 'is_lease', 'lease_frequency', 'lease_amount',
  'return_photo', 'condition_at_return', 'return_date',
];

const LENDER_STATUSES = ['returned', 'active', 'requested_back', 'lost', 'stolen'];
const BORROWER_RETURNABLE_FROM = ['active', 'overdue', 'requested_back'];

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user || !user.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { loan_id, changes } = body;
    if (!loan_id || !changes || typeof changes !== 'object' || Array.isArray(changes)) {
      return Response.json({ error: 'loan_id and changes object required' }, { status: 400 });
    }

    for (const key of Object.keys(changes)) {
      if (IMMUTABLE.has(key)) {
        return Response.json({ error: `Cannot modify field: ${key}` }, { status: 400 });
      }
    }

    const loans = await base44.asServiceRole.entities.LoanItem.filter({ id: loan_id });
    const loan = loans[0];
    if (!loan) return Response.json({ error: 'Loan not found' }, { status: 404 });

    const callerEmail = norm(user.email);
    const isLender = norm(loan.lender_email) === callerEmail;
    const isBorrower = norm(loan.borrower_email) === callerEmail;
    if (!isLender && !isBorrower) {
      return Response.json({ error: 'Forbidden: not a party to this loan' }, { status: 403 });
    }

    const allowed = {};

    // Either party: tracker fields
    for (const k of TRACKER_FIELDS) {
      if (k in changes) allowed[k] = changes[k];
    }

    if ('status' in changes) {
      const requestedStatus = changes.status;
      if (isBorrower && !isLender) {
        // Borrower may only set return_pending, and only from an active-ish state.
        if (requestedStatus !== 'return_pending') {
          return Response.json({ error: 'Borrower may only set status to return_pending' }, { status: 403 });
        }
        if (!BORROWER_RETURNABLE_FROM.includes(loan.status)) {
          return Response.json({ error: 'Item is not in a returnable state' }, { status: 400 });
        }
        allowed.status = 'return_pending';
      } else if (isLender) {
        if (!LENDER_STATUSES.includes(requestedStatus)) {
          return Response.json({ error: 'Lender may not set that status' }, { status: 403 });
        }
        allowed.status = requestedStatus;
      }
    }

    if (isBorrower) {
      for (const k of BORROWER_FIELDS) {
        if (k in changes) allowed[k] = changes[k];
      }
    }

    if (isLender) {
      for (const k of LENDER_FIELDS) {
        if (k in changes) allowed[k] = changes[k];
      }
    }

    const updated = await base44.asServiceRole.entities.LoanItem.update(loan_id, allowed);
    return Response.json({ loan: updated });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});