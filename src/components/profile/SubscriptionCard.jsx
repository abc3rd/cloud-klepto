import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Crown, RefreshCw } from "lucide-react";
import UpgradeSheet from "../common/UpgradeSheet";
import { usePremiumStatus } from "@/hooks/usePremiumStatus";

// Shown on the Profile page. Free users see an upgrade CTA; premium users see
// confirmation. Also handles the ?upgraded=1 redirect back from Polar checkout —
// the webhook usually beats the redirect, but "Refresh status" covers the race.
export default function SubscriptionCard({ user, onUserUpdated }) {
  const queryClient = useQueryClient();
  const [checking, setChecking] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const { isPremium: isPremiumUser } = usePremiumStatus(user?.email);
  const isPremium = user?.role === "admin" || isPremiumUser;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("upgraded") === "1") {
      refreshStatus();
      params.delete("upgraded");
      const newUrl = `${window.location.pathname}${params.toString() ? `?${params}` : ""}`;
      window.history.replaceState({}, document.title, newUrl);
    }
  }, []);

  const refreshStatus = async () => {
    setChecking(true);
    try {
      const fresh = await base44.auth.me();
      onUserUpdated?.(fresh);
      queryClient.invalidateQueries({ queryKey: ["premiumStatus"] });
    } catch {
      /* no-op */
    }
    setChecking(false);
  };

  if (!user) return null;

  return (
    <Card className="p-4 border-border/50 space-y-3">
      <div className="flex items-center gap-3">
        <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${isPremium ? "bg-primary/10" : "bg-muted"}`}>
          <Crown className={`w-4 h-4 ${isPremium ? "text-primary" : "text-muted-foreground"}`} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold">Cloud Klepto {isPremium ? "Premium" : "Free"}</p>
          <p className="text-xs text-muted-foreground">
            {isPremium ? "Unlimited loans & Sheets export unlocked" : "Capped at 3 active loans"}
          </p>
        </div>
        {isPremium && <Badge className="bg-primary/10 text-primary border-0">Active</Badge>}
      </div>

      {!isPremium && (
        <Button onClick={() => setUpgradeOpen(true)} className="w-full h-11 rounded-2xl font-semibold gap-2">
          <Crown className="w-4 h-4" />
          Upgrade to Premium
        </Button>
      )}

      {!isPremium && (
        <button
          onClick={refreshStatus}
          disabled={checking}
          className="w-full text-xs text-muted-foreground flex items-center justify-center gap-1.5 min-h-[32px]"
        >
          <RefreshCw className={`w-3 h-3 ${checking ? "animate-spin" : ""}`} />
          {checking ? "Checking…" : "Just upgraded? Refresh status"}
        </button>
      )}

      <UpgradeSheet open={upgradeOpen} onOpenChange={setUpgradeOpen} />
    </Card>
  );
}