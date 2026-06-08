import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, CheckCircle2, Clock, AlertCircle, ChevronDown, ChevronUp, Check } from "lucide-react";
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

export default function PeerLedger({ lenderEmail, borrowerEmail, lenderName, borrowerName, currentUserEmail }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [confirming, setConfirming] = useState(null);

  // Sort emails for consistent pair key
  const [party_a, party_b] = [lenderEmail, borrowerEmail].sort();

  useEffect(() => {
    fetchEntries();
    // Subscribe to real-time updates
    const unsubscribe = base44.entities.TradeLedgerEntry.subscribe((event) => {
      if (
        (event.data?.party_a_email === party_a && event.data?.party_b_email === party_b) ||
        (event.data?.party_a_email === party_b && event.data?.party_b_email === party_a)
      ) {
        fetchEntries();
      }
    });
    return () => unsubscribe();
  }, [lenderEmail, borrowerEmail]);

  const fetchEntries = async () => {
    setLoading(true);
    const results = await base44.entities.TradeLedgerEntry.filter({
      party_a_email: party_a,
      party_b_email: party_b,
    });
    // Sort by date descending
    results.sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
    setEntries(results);
    setLoading(false);
  };

  const handleConfirm = async (entryId) => {
    setConfirming(entryId);
    await base44.functions.invoke("confirmLedgerEntry", { entry_id: entryId });
    await fetchEntries();
    setConfirming(null);
  };

  const pendingConfirmations = entries.filter((e) => {
    if (!e.requires_confirmation) return false;
    const isPartyA = e.party_a_email === currentUserEmail;
    const isPartyB = e.party_b_email === currentUserEmail;
    if (isPartyA && !e.confirmed_by_a) return true;
    if (isPartyB && !e.confirmed_by_b) return true;
    return false;
  });

  const isMutuallyConfirmed = (entry) => entry.confirmed_by_a && entry.confirmed_by_b;
  const myConfirmation = (entry) => {
    if (entry.party_a_email === currentUserEmail) return entry.confirmed_by_a;
    if (entry.party_b_email === currentUserEmail) return entry.confirmed_by_b;
    return false;
  };

  const otherPartyName = lenderEmail === currentUserEmail ? borrowerName : lenderName;

  return (
    <Card className="border-border/50 overflow-hidden">
      <button
        className="w-full flex items-center justify-between p-4"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-primary" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold">Trade Ledger</p>
            <p className="text-xs text-muted-foreground">
              With {otherPartyName} · {entries.length} event{entries.length !== 1 ? "s" : ""}
            </p>
          </div>
          {pendingConfirmations.length > 0 && (
            <Badge className="bg-yellow-500 text-white border-0 text-[10px] ml-1">
              {pendingConfirmations.length} pending
            </Badge>
          )}
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">
              {loading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-14 rounded-xl bg-muted animate-pulse" />
                  ))}
                </div>
              ) : entries.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">No ledger entries yet.</p>
              ) : (
                <div className="space-y-2">
                  {entries.map((entry, idx) => {
                    const confirmed = isMutuallyConfirmed(entry);
                    const myConf = myConfirmation(entry);
                    const needsMyConfirmation =
                      entry.requires_confirmation && !myConf && (
                        entry.party_a_email === currentUserEmail || entry.party_b_email === currentUserEmail
                      );

                    return (
                      <motion.div
                        key={entry.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.03 }}
                        className={`rounded-xl border p-3 ${EVENT_COLORS[entry.event_type] || "bg-muted/50 border-border"}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-semibold">
                                {EVENT_LABELS[entry.event_type] || entry.event_type}
                              </span>
                              <span className="text-[10px] opacity-60">· {entry.item_name}</span>
                            </div>
                            {entry.event_detail && (
                              <p className="text-[11px] opacity-70 mt-0.5 truncate">{entry.event_detail}</p>
                            )}
                            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                              <span className="text-[10px] opacity-60">
                                {entry.event_date ? format(parseISO(entry.event_date), "MMM d, yyyy") : ""}
                              </span>
                              {entry.requires_confirmation && (
                                <div className="flex items-center gap-1">
                                  {/* Party A */}
                                  <span className={`text-[10px] flex items-center gap-0.5 ${entry.confirmed_by_a ? "text-emerald-600" : "opacity-50"}`}>
                                    {entry.confirmed_by_a ? <CheckCircle2 className="w-2.5 h-2.5" /> : <Clock className="w-2.5 h-2.5" />}
                                    {entry.party_a_name?.split(" ")[0]}
                                  </span>
                                  <span className="text-[10px] opacity-40">·</span>
                                  {/* Party B */}
                                  <span className={`text-[10px] flex items-center gap-0.5 ${entry.confirmed_by_b ? "text-emerald-600" : "opacity-50"}`}>
                                    {entry.confirmed_by_b ? <CheckCircle2 className="w-2.5 h-2.5" /> : <Clock className="w-2.5 h-2.5" />}
                                    {entry.party_b_name?.split(" ")[0]}
                                  </span>
                                </div>
                              )}
                              {!entry.requires_confirmation && confirmed !== false && (
                                <span className="text-[10px] text-emerald-600 flex items-center gap-0.5">
                                  <CheckCircle2 className="w-2.5 h-2.5" /> Synced
                                </span>
                              )}
                            </div>
                          </div>

                          {needsMyConfirmation && (
                            <Button
                              size="sm"
                              className="h-7 px-2.5 rounded-lg text-[11px] gap-1 flex-shrink-0 bg-current/20 border border-current/30 text-current hover:bg-current/30"
                              style={{ background: "rgba(0,0,0,0.1)", color: "inherit" }}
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
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}