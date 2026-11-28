import { useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Search, ScanLine, X } from "lucide-react";
import HandleLookup from "../requests/HandleLookup";
import QRScanner from "../requests/QRScanner";

// One row of recent people plus a "Find" option (@handle, QR scan, or name + email).
// value / onChange use { name, email }.
export default function PersonPicker({ userEmail, value, onChange, label }) {
  const [finding, setFinding] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [manual, setManual] = useState({ name: "", email: "" });

  const { data: loans = [] } = useQuery({
    queryKey: ["loans"],
    queryFn: () => base44.entities.LoanItem.list("-created_date", 200),
    enabled: !!userEmail,
  });

  const recent = [
    ...new Map(
      loans
        .flatMap((l) => [
          { name: l.lender_name, email: l.lender_email },
          { name: l.borrower_name, email: l.borrower_email },
        ])
        .filter((c) => c.email && c.email !== userEmail)
        .map((c) => [c.email, c])
    ).values(),
  ].slice(0, 4);

  const pick = (p) => {
    onChange({ name: p.name || p.email, email: String(p.email).toLowerCase().trim() });
    setFinding(false);
    setScanning(false);
  };

  const handleScan = useCallback((raw) => {
    try {
      const data = JSON.parse(raw);
      if (data?.email) pick({ name: data.name || data.email, email: data.email });
    } catch (_) {
      /* not a Cloud Klepto code */
    }
    setScanning(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedIsRecent = value && recent.some((r) => r.email === value.email);
  const manualReady = manual.name.trim() && /.+@.+\..+/.test(manual.email.trim());

  return (
    <div>
      <p className="text-sm font-bold text-muted-foreground mb-3">{label}</p>
      <div className="flex gap-3.5 overflow-x-auto pb-1">
        {value && !selectedIsRecent && (
          <PersonBubble person={value} selected onClick={() => {}} />
        )}
        {recent.map((p) => (
          <PersonBubble key={p.email} person={p} selected={value?.email === p.email} onClick={() => pick(p)} />
        ))}
        <button
          type="button"
          onClick={() => setFinding((v) => !v)}
          className="flex flex-col items-center gap-1.5 flex-shrink-0 min-w-[56px]"
        >
          <span className="w-14 h-14 rounded-full bg-muted/60 border border-border flex items-center justify-center">
            {finding ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
          </span>
          <span className="text-xs font-semibold text-muted-foreground">{finding ? "Close" : "Find"}</span>
        </button>
      </div>

      {finding && (
        <div className="mt-4 p-4 rounded-3xl bg-muted/40 space-y-4">
          {scanning ? (
            <div className="space-y-3">
              <QRScanner onScan={handleScan} />
              <button type="button" onClick={() => setScanning(false)} className="w-full h-11 rounded-full border border-border text-sm font-semibold">
                Cancel scan
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setScanning(true)}
              className="w-full h-12 rounded-full bg-card border border-border flex items-center justify-center gap-2 text-sm font-bold"
            >
              <ScanLine className="w-4 h-4 text-primary" />
              Scan their code
            </button>
          )}
          <HandleLookup compact onResolved={pick} />
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground">Or type their name and email</p>
            <input
              aria-label="Their name"
              placeholder="Name"
              value={manual.name}
              onChange={(e) => setManual((m) => ({ ...m, name: e.target.value }))}
              className="w-full h-11 rounded-xl bg-card border border-border px-3 text-sm"
            />
            <input
              aria-label="Their email"
              type="email"
              placeholder="Email"
              value={manual.email}
              onChange={(e) => setManual((m) => ({ ...m, email: e.target.value }))}
              className="w-full h-11 rounded-xl bg-card border border-border px-3 text-sm"
            />
            <button
              type="button"
              disabled={!manualReady}
              onClick={() => pick({ name: manual.name.trim(), email: manual.email })}
              className="w-full h-11 rounded-full bg-foreground text-background text-sm font-bold disabled:opacity-40"
            >
              Use this person
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PersonBubble({ person, selected, onClick }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-1.5 flex-shrink-0 min-w-[56px]">
      <span
        className={`w-14 h-14 rounded-full flex items-center justify-center font-extrabold text-lg ${
          selected ? "bg-primary text-primary-foreground ring-4 ring-primary/25" : "bg-accent text-primary"
        }`}
      >
        {(person.name || person.email || "?").charAt(0).toUpperCase()}
      </span>
      <span className="text-xs font-semibold text-foreground/80 max-w-[64px] truncate">
        {(person.name || person.email).split(" ")[0]}
      </span>
    </button>
  );
}
