import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Send, X, QrCode } from "lucide-react";
import { format, addDays } from "date-fns";
import QRScanner from "./QRScanner";
import HandleLookup from "./HandleLookup";
import { resolveScannedQr } from "@/lib/qrPerson";

const ITEM_PRESETS = ["Hammer", "Drill", "Ladder", "Camera", "Extension Cord", "Bike", "Lawn Mower"];
const DURATIONS = [
  { label: "Same day", days: 0 },
  { label: "1 day", days: 1 },
  { label: "3 days", days: 3 },
  { label: "1 week", days: 7 },
  { label: "2 weeks", days: 14 },
  { label: "Custom", days: "custom" },
];

const todayStr = () => format(new Date(), "yyyy-MM-dd");

export default function QuickRequestForm({ user, lender, pending, onSubmit, onLenderScanned, onClearLender }) {
  const [scanning, setScanning] = useState(false);
  const [item, setItem] = useState("");
  const [customItem, setCustomItem] = useState("");
  const [days, setDays] = useState(7);
  const [customFrom, setCustomFrom] = useState(todayStr());
  const [customTo, setCustomTo] = useState(format(addDays(new Date(), 7), "yyyy-MM-dd"));
  const [message, setMessage] = useState("");

  // Accepts both the new URL QR format and legacy JSON codes.
  const handleScan = useCallback(async (raw) => {
    setScanning(false);
    try {
      const person = await resolveScannedQr(raw);
      if (person) onLenderScanned(person);
    } catch (_) {
      /* not a Cloud Klepto QR — ignore */
    }
  }, [onLenderScanned]);

  const itemName = item === "Other" ? customItem : item;
  const fromDate = days === "custom" ? customFrom : todayStr();
  const toDate = days === "custom" ? customTo : format(addDays(new Date(), days), "yyyy-MM-dd");
  const ready = lender?.email && itemName.trim() && fromDate && toDate && new Date(toDate) >= new Date(fromDate);

  const submit = (e) => {
    e.preventDefault();
    if (!ready) return;
    onSubmit({
      lender_name: lender.name,
      lender_email: String(lender.email).toLowerCase().trim(),
      item_name: itemName.trim(),
      item_description: "",
      requested_from_date: fromDate,
      requested_to_date: toDate,
      message,
      requester_name: user?.full_name || "Me",
      requester_email: user?.email,
      status: "pending",
    });
    setItem(""); setCustomItem(""); setDays(7); setMessage("");
  };

  const chip = (on, base = "bg-muted/50 border-border text-foreground") =>
    on ? "bg-primary text-primary-foreground border-primary" : base;

  return (
    <div className="space-y-5">
      {!lender ? (
        scanning ? (
          <div className="space-y-3">
            <QRScanner onScan={handleScan} />
            <Button type="button" variant="outline" className="w-full rounded-xl h-11" onClick={() => setScanning(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <button type="button" onClick={() => setScanning(true)}
              className="w-full p-6 rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 flex flex-col items-center gap-2 active:scale-[0.98] transition tap-target">
              <div className="w-12 h-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center">
                <QrCode className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-primary">Scan Lender's QR Code</p>
              <p className="text-xs text-muted-foreground text-center">Point your camera at their Cloud Klepto QR for an instant request.</p>
            </button>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <div className="flex-1 h-px bg-border" />or<div className="flex-1 h-px bg-border" />
            </div>
            <HandleLookup onResolved={onLenderScanned} />
          </div>
        )
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
            <div className="min-w-0">
              <p className="text-xs uppercase font-semibold text-emerald-700">Lending from</p>
              <p className="text-sm font-semibold truncate">{lender.name}</p>
              <p className="text-xs text-muted-foreground truncate">{lender.email}</p>
            </div>
            <button type="button" onClick={onClearLender}
              className="h-9 w-9 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted tap-target">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">What do you need?</Label>
            <div className="flex flex-wrap gap-2">
              {ITEM_PRESETS.map((it) => (
                <button key={it} type="button" onClick={() => setItem(it)}
                  className={`px-3.5 h-10 rounded-full text-xs font-semibold border transition tap-target ${chip(item === it)}`}>
                  {it}
                </button>
              ))}
              <button type="button" onClick={() => setItem("Other")}
                className={`px-3.5 h-10 rounded-full text-xs font-semibold border transition tap-target ${chip(item === "Other")}`}>
                + Other
              </button>
            </div>
            {item === "Other" && (
              <Input placeholder="Type the item name..." value={customItem} onChange={(e) => setCustomItem(e.target.value)}
                className="h-11 rounded-xl bg-muted/50 border-0 text-sm mt-2" />
            )}
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">How long?</Label>
            <div className="flex flex-wrap gap-2">
              {DURATIONS.map((d) => (
                <button key={d.label} type="button" onClick={() => setDays(d.days)}
                  className={`px-3.5 h-10 rounded-full text-xs font-semibold border transition tap-target ${chip(days === d.days)}`}>
                  {d.label}
                </button>
              ))}
            </div>
            {days === "custom" && (
              <div className="grid grid-cols-2 gap-3 mt-2">
                <Input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="h-11 rounded-xl bg-muted/50 border-0 text-sm" />
                <Input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="h-11 rounded-xl bg-muted/50 border-0 text-sm" />
              </div>
            )}
            <p className="text-xs text-muted-foreground pt-1">
              {format(new Date(fromDate), "MMM d")} – {format(new Date(toDate), "MMM d, yyyy")}
            </p>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Note (optional)</Label>
            <Textarea placeholder="Any specifics the lender should know..." value={message} onChange={(e) => setMessage(e.target.value)}
              className="rounded-xl bg-muted/50 border-0 text-sm min-h-[64px]" />
          </div>

          <Button type="submit" disabled={pending || !ready}
            className="w-full h-14 rounded-2xl text-base font-semibold bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25 gap-2">
            {pending
              ? <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
              : <><Send className="w-4 h-4" />Send Request</>}
          </Button>
        </form>
      )}
    </div>
  );
}