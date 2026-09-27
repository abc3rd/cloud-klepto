import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileSpreadsheet, ExternalLink, CheckCircle2, Loader2, Lock } from "lucide-react";
import UpgradeSheet from "../common/UpgradeSheet";
import { usePremiumStatus } from "@/hooks/usePremiumStatus";

export default function SheetExport({ user }) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const fetchStatus = async () => {
    try {
      const res = await base44.functions.invoke("exportLoansToSheet", { action: "status" });
      setStatus(res.data);
    } catch {
      setStatus(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (user) fetchStatus();
  }, [user]);

  const handleExport = async () => {
    setExporting(true);
    setError("");
    try {
      const res = await base44.functions.invoke("exportLoansToSheet", { action: "export" });
      setStatus({ configured: true, spreadsheet_url: res.data?.spreadsheet_url });
    } catch (e) {
      if (e.response?.data?.error === "upgrade_required") {
        setUpgradeOpen(true);
      } else {
        setError(e.response?.data?.message || e.response?.data?.error || e.message || "Export failed");
      }
    }
    setExporting(false);
  };

  const { isPremium: isPremiumUser } = usePremiumStatus(user?.email);
  const isPremium = user?.role === "admin" || isPremiumUser;

  if (loading) return null;

  return (
    <Card className="p-4 border-border/50 space-y-3">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 flex items-center justify-center">
          <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold">Export to Google Sheets</p>
          <p className="text-xs text-muted-foreground">Active & completed loans — auto-updated on return</p>
        </div>
        {status?.configured && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
      </div>

      {status?.spreadsheet_url && (
        <a
          href={status.spreadsheet_url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 text-xs text-primary font-medium"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Open your sheet
        </a>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}

      <Button
        onClick={() => (isPremium ? handleExport() : setUpgradeOpen(true))}
        disabled={exporting}
        variant={isPremium ? "default" : "outline"}
        className="w-full h-11 rounded-2xl font-semibold gap-2"
      >
        {exporting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : isPremium ? (
          <FileSpreadsheet className="w-4 h-4" />
        ) : (
          <Lock className="w-4 h-4" />
        )}
        {exporting ? "Exporting…" : isPremium ? (status?.configured ? "Refresh sheet" : "Export to Sheets") : "Unlock with Premium"}
      </Button>
      <UpgradeSheet
        open={upgradeOpen}
        onOpenChange={setUpgradeOpen}
        reason="Google Sheets export is a Cloud Klepto Premium feature."
      />
    </Card>
  );
}