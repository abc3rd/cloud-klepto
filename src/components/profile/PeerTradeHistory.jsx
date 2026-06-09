import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle2, Clock, Check, BookOpen } from "lucide-react";
import { format, parseISO } from "date-fns";

const EVENT_LABELS = {
  loan_created: "Loan Created",
  return_submitted: "Return Submitted",
  return_confirmed: "Return Confirmed",
  extension_requested: "Extension Requested",
  payment_recorded: "Payment Recorded",
  marked_lost: "Marked Lost",
  marked_stolen: "Marked Stolen",
  converted_to_lease: "Converted to Lease",
};

const EVENT_COLORS = {
  loan_created: "bg-primary/10 text-primary border-primary/20",
  return_submitted: "bg-yellow-500/10 text-yellow-700 border-yellow-500/20",
  return_confirmed: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20",
  extension_requested: "bg-blue-500/10 text-blue-700 border-blue-500/20",
  payment_recorded: "bg-purple-500/10 text-purple-700 border-purple-500/20",
  marked_lost: "bg-destructive/10 text-destructive border-destructive/20",
  marked_stolen: "bg-destructive/10 text-destructive border-destructive/20",
  converted_to_lease: "bg-primary/10 text-primary border-primary/20",
};

export default function PeerTradeHistory({ currentUserEmail, peerEmail, peerName }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(null);

  const [party_a, party_b] = [currentUserEmail, peerEmail].sort();

  useEffect(() => {
    fetchEntries();
    const unsub = base44.entities.TradeLedgerEntry.subscribe((event) => {
      if (
        event.data?.party_a_email === party_a &&
        event.data?.party_b_email === party_b
      ) fetchEntries();
    });
    return () => unsub();
  }, [currentUserEmail, peerEmail]);

  const fetchEntries = async () => {
    setLoading(true);
    const results = await base44.entities.TradeLedgerEntry.filter({
      party_a_email: party_a,
      party_b_email: party_b,
    });
    // Chronological ascending (oldest first) for a timeline feel
    results.sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
    setEntries(results);
    setLoading(false);
  };

  const handleConfirm = async (entryId) => {
    setConfirming(entryId);
    await base44.functions.invoke("confirmLedgerEntry", { entry_id: entryId });
    await fetchEntries();
    setConfirming(null);
  };

  const myConfirmation = (entry) => {
    if (entry.party_a_email === currentUserEmail) return entry.confirmed_by_a;
    if (entry.party_b_email === currentUserEmail) return entry.confirmed_by_b;
    return false;
  };

  const pendingCount = entries.filter((e) => {
    if (!e.requires_confirmation) return false;
    return !myConfirmation(e);
  }).length;

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
          <BookOpen className="w-5 h-5 text-muted-foreground" />
        </div>
        <p className="text-sm font-medium">No trade history yet</p>
        <p className="text-xs text-muted-foreground">Events from loans with {peerName} will appear here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {pendingCount > 0 && (
        <Badge className="bg-yellow-500 text-white border-0 text-xs w-full justify-center py-1.5 rounded-xl">
          {pendingCount} event{pendingCount !== 1 ? "s" : ""} awaiting your acknowledgement
        </Badge>
      )}

      {/* Timeline */}
      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-[19px] top-6 bottom-6 w-px bg-border" />

        <div className="space-y-3">
          {entries.map((entry, idx) => {
            const needsMyConfirmation =
              entry.requires_confirmation && !myConfirmation(entry);
            const bothConfirmed = entry.confirmed_by_a && entry.confirmed_by_b;

            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.04 }}
                className="flex gap-3"
              >
                {/* Timeline dot */}
                <div className={`flex-shrink-0 w-10 h-10 rounded-full border-2 flex items-center justify-center z-10 ${
                  bothConfirmed
                    ? "bg-emerald-50 border-emerald-300 dark:bg-emerald-950"
                    : needsMyConfirmation
                    ? "bg-yellow-50 border-yellow-300 dark:bg-yellow-950"
                    : "bg-card border-border"
                }`}>
                  {bothConfirmed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : needsMyConfirmation ? (
                    <Clock className="w-4 h-4 text-yellow-500" />
                  ) : (
                    <span className="text-xs font-bold text-muted-foreground">{idx + 1}</span>
                  )}
                </div>

                {/* Content */}
                <div className={`flex-1 rounded-xl border p-3 ${EVENT_COLORS[entry.event_type] || "bg-muted/50 border-border"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold">
                          {EVENT_LABELS[entry.event_type] || entry.event_type}
                        </span>
                        <span className="text-xs opacity-60">· {entry.item_name}</span>
                      </div>
                      {entry.event_detail && (
                        <p className="text-xs opacity-70 mt-0.5">{entry.event_detail}</p>
                      )}
                      <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                        <span className="text-xs opacity-50">
                          {entry.event_date
                            ? format(parseISO(entry.event_date), "MMM d, yyyy")
                            : format(new Date(entry.created_date), "MMM d, yyyy")}
                        </span>
                        {entry.requires_confirmation && (
                          <div className="flex items-center gap-1">
                            <span className={`text-xs flex items-center gap-0.5 ${entry.confirmed_by_a ? "text-emerald-600" : "opacity-40"}`}>
                              {entry.confirmed_by_a ? <CheckCircle2 className="w-2.5 h-2.5" /> : <Clock className="w-2.5 h-2.5" />}
                              {entry.party_a_name?.split(" ")[0]}
                            </span>
                            <span className="text-xs opacity-30">·</span>
                            <span className={`text-xs flex items-center gap-0.5 ${entry.confirmed_by_b ? "text-emerald-600" : "opacity-40"}`}>
                              {entry.confirmed_by_b ? <CheckCircle2 className="w-2.5 h-2.5" /> : <Clock className="w-2.5 h-2.5" />}
                              {entry.party_b_name?.split(" ")[0]}
                            </span>
                          </div>
                        )}
                        {!entry.requires_confirmation && (
                          <span className="text-xs text-emerald-600 flex items-center gap-0.5">
                            <CheckCircle2 className="w-2.5 h-2.5" /> Synced
                          </span>
                        )}
                      </div>
                    </div>

                    {needsMyConfirmation && (
                      <Button
                        size="sm"
                        className="min-h-[44px] min-w-[44px] px-3 rounded-xl text-xs gap-1 flex-shrink-0"
                        style={{ background: "rgba(0,0,0,0.1)", color: "inherit", border: "1px solid rgba(0,0,0,0.15)" }}
                        onClick={() => handleConfirm(entry.id)}
                        disabled={confirming === entry.id}
                      >
                        {confirming === entry.id ? (
                          <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Check className="w-3 h-3" />
                        )}
                        Acknowledge
                      </Button>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}