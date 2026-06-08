import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { BookOpen, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function PendingLedgerAlerts({ userEmail }) {
  const [pending, setPending] = useState([]);

  useEffect(() => {
    if (!userEmail) return;
    fetchPending();
    const unsub = base44.entities.TradeLedgerEntry.subscribe(() => fetchPending());
    return () => unsub();
  }, [userEmail]);

  const fetchPending = async () => {
    // Get all entries where this user is a party
    const [asA, asB] = await Promise.all([
      base44.entities.TradeLedgerEntry.filter({ party_a_email: userEmail }),
      base44.entities.TradeLedgerEntry.filter({ party_b_email: userEmail }),
    ]);
    const all = [...asA, ...asB];
    const myPending = all.filter((e) => {
      if (!e.requires_confirmation) return false;
      if (e.party_a_email === userEmail && !e.confirmed_by_a) return true;
      if (e.party_b_email === userEmail && !e.confirmed_by_b) return true;
      return false;
    });
    setPending(myPending);
  };

  if (pending.length === 0) return null;

  // Group by loan_id to avoid many entries for same loan
  const byLoan = [...new Map(pending.map((e) => [e.loan_id, e])).values()];

  return (
    <div className="mb-5 space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Needs Your Acknowledgment</p>
      {byLoan.map((entry) => (
        <Link key={entry.id} to={`/loan/${entry.loan_id}`}>
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-primary/5 border border-primary/20">
            <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <BookOpen className="w-3.5 h-3.5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-primary">Ledger Update</p>
              <p className="text-xs text-muted-foreground truncate">{entry.item_name} · {entry.event_detail || entry.event_type.replace(/_/g, " ")}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          </div>
        </Link>
      ))}
    </div>
  );
}