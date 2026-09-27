import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Send } from "lucide-react";
import MobileHeader from "../components/layout/MobileHeader";
import { motion } from "framer-motion";
import SmartPhotoCapture from "../components/loans/SmartPhotoCapture";
import HandleLookup from "../components/requests/HandleLookup";
import { recordLedgerEvent } from "../hooks/useLedger";
import UpgradeSheet from "../components/common/UpgradeSheet";

export default function CreateLoan() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState("");
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    base44.auth.me().then(setUser);
  }, []);

  const scanned = location.state || {};
  const [form, setForm] = useState({
    item_name: "",
    item_description: "",
    item_photo: "",
    tag: "other",
    borrower_name: scanned.borrower_name || "",
    borrower_email: scanned.borrower_email || "",
    due_date: "",
    condition_at_loan: "good",
    notes: "",
    late_fee: "",
  });

  const TAG_OPTIONS = [
    { value: "electronics", label: "Electronics", icon: "🔌" },
    { value: "tools", label: "Tools", icon: "🔧" },
    { value: "clothing", label: "Clothing", icon: "👕" },
    { value: "other", label: "Other", icon: "📦" },
  ];

  const createMutation = useMutation({
    mutationFn: (data) => base44.functions.invoke("createLoanEntry", data).then((r) => r.data.loan),
    onError: (e) => {
      if (e.response?.data?.error === "upgrade_required") {
        setUpgradeReason(e.response.data.message);
        setUpgradeOpen(true);
      } else {
        setSubmitError(e.response?.data?.error || e.response?.data?.message || e.message || "Could not create loan. Please try again.");
      }
    },
    onSuccess: (newLoan) => {
      queryClient.invalidateQueries({ queryKey: ["loans"] });
      base44.analytics.track({ eventName: "loan_created" });
      // Record ledger entry — borrower must acknowledge the loan
      recordLedgerEvent({
        loan: newLoan,
        event_type: "loan_created",
        event_detail: `Loaned due ${newLoan.due_date}${newLoan.notes ? ` · ${newLoan.notes}` : ""}`,
        requires_confirmation: true,
      });
      // Notify the borrower (email + push) — non-blocking; never fail loan creation on it.
      base44.functions.invoke("notifyLoanCreated", { loan_id: newLoan.id }).catch((e) => {
        console.warn("notifyLoanCreated failed", e);
      });
      // If the borrower isn't a registered user yet, send them an email invitation so they
      // can create an account, accept the loan, and start receiving notifications. Non-blocking.
      base44.functions.invoke("inviteUnregisteredUser", {
        email: newLoan.borrower_email,
        role: "user",
      }).catch((e) => console.warn("borrower invite failed", e));
      navigate("/");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    createMutation.mutate({
      ...form,
      borrower_email: form.borrower_email.toLowerCase().trim(),
      late_fee: form.late_fee ? parseFloat(form.late_fee) : undefined,
    });
  };

  const updateField = (key, value) => setForm((p) => ({ ...p, [key]: value }));

  return (
    <div className="px-5 pb-4">
      <MobileHeader title="New Loan" />

      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6"
      >
        <div className="space-y-1">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Item Photo</Label>
          <SmartPhotoCapture
            onPhotoTaken={(url) => updateField("item_photo", url)}
            onNameSuggested={(name) => { if (!form.item_name) updateField("item_name", name); }}
            showAiNaming={true}
          />
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Item Name</Label>
          <Input
            placeholder="e.g., MacBook Pro, Power Drill..."
            value={form.item_name}
            onChange={(e) => updateField("item_name", e.target.value)}
            className="h-12 rounded-xl bg-muted/50 border-0 text-sm"
            required
          />
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Description</Label>
          <Textarea
            placeholder="Any details about the item..."
            value={form.item_description}
            onChange={(e) => updateField("item_description", e.target.value)}
            className="rounded-xl bg-muted/50 border-0 text-sm min-h-[80px]"
          />
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Category</Label>
          <div className="grid grid-cols-4 gap-2">
            {TAG_OPTIONS.map((t) => (
              <button
                type="button"
                key={t.value}
                onClick={() => updateField("tag", t.value)}
                className={`p-3 rounded-xl border text-center transition-all ${
                  form.tag === t.value
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-muted/30 text-muted-foreground"
                }`}
              >
                <div className="text-lg mb-1">{t.icon}</div>
                <p className="text-xs font-medium">{t.label}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Borrower's @handle (optional)</Label>
          <HandleLookup
            onResolved={(u) => {
              updateField("borrower_name", u.name);
              updateField("borrower_email", u.email);
            }}
          />
          <p className="text-xs text-muted-foreground">Look up a Cloud Klepto user by their @KleptoKontact to autofill the borrower below.</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Borrower Name</Label>
            <Input
              placeholder="Name"
              value={form.borrower_name}
              onChange={(e) => updateField("borrower_name", e.target.value)}
              className="h-12 rounded-xl bg-muted/50 border-0 text-sm"
              required
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Borrower Email</Label>
            <Input
              type="email"
              placeholder="Email"
              value={form.borrower_email}
              onChange={(e) => updateField("borrower_email", e.target.value)}
              className="h-12 rounded-xl bg-muted/50 border-0 text-sm"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Return By</Label>
            <Input
              type="date"
              value={form.due_date}
              onChange={(e) => updateField("due_date", e.target.value)}
              className="h-12 rounded-xl bg-muted/50 border-0 text-sm"
              required
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Condition</Label>
            <Select value={form.condition_at_loan} onValueChange={(v) => updateField("condition_at_loan", v)}>
              <SelectTrigger className="h-12 rounded-xl bg-muted/50 border-0 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="like_new">Like New</SelectItem>
                <SelectItem value="good">Good</SelectItem>
                <SelectItem value="fair">Fair</SelectItem>
                <SelectItem value="poor">Poor</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Late Fee (optional)</Label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
            <Input
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={form.late_fee}
              onChange={(e) => updateField("late_fee", e.target.value)}
              className="h-12 rounded-xl bg-muted/50 border-0 text-sm pl-7"
            />
          </div>
          <p className="text-xs text-muted-foreground">If set, this amount will appear in overdue reminder emails sent to the borrower.</p>
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Notes</Label>
          <Textarea
            placeholder="Any loan terms or agreements..."
            value={form.notes}
            onChange={(e) => updateField("notes", e.target.value)}
            className="rounded-xl bg-muted/50 border-0 text-sm min-h-[80px]"
          />
        </div>

        {submitError && (
          <p className="text-sm text-destructive text-center">{submitError}</p>
        )}

        <Button
          type="submit"
          disabled={createMutation.isPending}
          className="w-full h-14 rounded-2xl text-base font-semibold bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25 gap-2"
        >
          {createMutation.isPending ? (
            <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <Send className="w-4 h-4" />
              Create Loan Agreement
            </>
          )}
        </Button>
      </motion.form>
      <UpgradeSheet open={upgradeOpen} onOpenChange={setUpgradeOpen} reason={upgradeReason} />
    </div>
  );
}