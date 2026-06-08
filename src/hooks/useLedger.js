import { base44 } from "@/api/base44Client";

/**
 * Records a ledger entry for a loan event.
 * Silently ignores errors so it never blocks the main flow.
 */
export async function recordLedgerEvent({ loan, event_type, event_detail, requires_confirmation = false }) {
  try {
    await base44.functions.invoke("recordLedgerEntry", {
      loan_id: loan.id,
      item_name: loan.item_name,
      lender_email: loan.lender_email,
      lender_name: loan.lender_name,
      borrower_email: loan.borrower_email,
      borrower_name: loan.borrower_name,
      event_type,
      event_detail: event_detail || "",
      requires_confirmation,
    });
  } catch (e) {
    console.warn("Ledger record failed (non-blocking):", e);
  }
}