import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Crown, Infinity as InfinityIcon, FileSpreadsheet, Loader2 } from "lucide-react";

const PERKS = [
  { icon: InfinityIcon, label: "Unlimited active loans (free plan caps at 3)" },
  { icon: FileSpreadsheet, label: "Google Sheets export & auto-sync" },
  { icon: Crown, label: "Priority due-date reminders" },
];

// Shared paywall — trigger with `open`/`onOpenChange`. Pass a `reason` string to
// contextualize why the user landed here (e.g. the loan cap message from the API).
export default function UpgradeSheet({ open, onOpenChange, reason }) {
  const [loadingInterval, setLoadingInterval] = useState(null);
  const [error, setError] = useState("");

  const startCheckout = async (interval) => {
    setLoadingInterval(interval);
    setError("");
    try {
      const res = await base44.functions.invoke("polarCheckout", { action: "checkout", interval });
      const url = res?.data?.url;
      if (url) {
        window.location.href = url;
      } else {
        setError("Couldn't start checkout. Try again in a moment.");
      }
    } catch (e) {
      setError(e.response?.data?.error || e.message || "Couldn't start checkout.");
    }
    setLoadingInterval(null);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-3xl">
        <SheetHeader className="text-left">
          <div className="w-11 h-11 rounded-2xl bg-primary/10 flex items-center justify-center mb-2">
            <Crown className="w-5 h-5 text-primary" />
          </div>
          <SheetTitle>Cloud Klepto Premium</SheetTitle>
          <SheetDescription>{reason || "Unlock unlimited loans and more."}</SheetDescription>
        </SheetHeader>

        <div className="space-y-3 my-5">
          {PERKS.map((p, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <p.icon className="w-4 h-4 text-primary" />
              </div>
              <span className="text-sm">{p.label}</span>
            </div>
          ))}
        </div>

        {error && <p className="text-xs text-destructive mb-3">{error}</p>}

        <div className="space-y-2">
          <Button
            onClick={() => startCheckout("month")}
            disabled={loadingInterval !== null}
            className="w-full h-14 rounded-2xl font-semibold gap-2"
          >
            {loadingInterval === "month" ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            $4.99/month
          </Button>
          <Button
            onClick={() => startCheckout("year")}
            disabled={loadingInterval !== null}
            variant="outline"
            className="w-full h-14 rounded-2xl font-semibold gap-2"
          >
            {loadingInterval === "year" ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            $29.99/year <span className="text-xs text-muted-foreground font-normal">(save ~50%)</span>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
