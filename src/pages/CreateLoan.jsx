import { useState, useEffect } from "react";
import { useNavigate, useLocation, useSearchParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { format } from "date-fns";
import { recordLedgerEvent } from "../hooks/useLedger";
import UpgradeSheet from "../components/common/UpgradeSheet";
import PersonPicker from "../components/simple/PersonPicker";
import BackByPicker, { defaultBackBy } from "../components/simple/BackByPicker";
import PhotoCircle from "../components/simple/PhotoCircle";
import { toast } from "@/components/ui/use-toast";

// One screen for both directions: Lend (I give it to someone) and Borrow (I ask someone for it).
export default function CreateLoan() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState(params.get("mode") === "borrow" ? "borrow" : "lend");
  const scanned = location.state || {};
  const [person, setPerson] = useState(
    scanned.borrower_email ? { name: scanned.borrower_name || scanned.borrower_email, email: scanned.borrower_email } : null
  );
  const [itemName, setItemName] = useState("");
  const [photo, setPhoto] = useState("");
  const [backBy, setBackBy] = useState(defaultBackBy());
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [error, setError] = useState("");
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState("");

  useEffect(() => {
    base44.auth.me().then(setUser);
  }, []);

  const lend = mode === "lend";
  const firstName = person ? (person.name || person.email).split(" ")[0] : "";

  const lendMutation = useMutation({
    mutationFn: (data) => base44.functions.invoke("createLoanEntry", data).then((r) => r.data.loan),
    onError: (e) => {
      if (e.response?.data?.error === "upgrade_required") {
        setUpgradeReason(e.response.data.message);
        setUpgradeOpen(true);
      } else {
        setError(e.response?.data?.error || e.message || "Couldn't save that. Please try again.");
      }
    },
    onSuccess: (newLoan) => {
      queryClient.invalidateQueries({ queryKey: ["loans"] });
      base44.analytics.track({ eventName: "loan_created" });
      recordLedgerEvent({
        loan: newLoan,
        event_type: "loan_created",
        event_detail: `Lent, back by ${newLoan.due_date}`,
        requires_confirmation: true,
      });
      base44.functions.invoke("notifyLoanCreated", { loan_id: newLoan.id }).catch((e) => console.warn("notifyLoanCreated failed", e));
      base44.functions
        .invoke("inviteUnregisteredUser", { email: newLoan.borrower_email, role: "user" })
        .catch((e) => console.warn("borrower invite failed", e));
      toast({ title: `Lent to ${firstName}`, description: "They'll get a note to confirm it." });
      navigate(`/loan/${newLoan.id}`, { replace: true });
    },
  });

  const borrowMutation = useMutation({
    mutationFn: (data) => base44.entities.ItemRequest.create(data),
    onError: (e) => setError(e.message || "Couldn't send that. Please try again."),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["requests"] });
      base44.functions
        .invoke("inviteUnregisteredUser", { email: created.lender_email, role: "user" })
        .catch((e) => console.warn("lender invite failed", e));
      base44.functions.invoke("notifyItemRequest", { request_id: created.id }).catch((e) => console.warn("notifyItemRequest failed", e));
      toast({ title: `Asked ${firstName}`, description: "You'll see it here once they say yes." });
      navigate("/", { replace: true });
    },
  });

  const pending = lendMutation.isPending || borrowMutation.isPending;
  const ready = itemName.trim() && person?.email && backBy && person.email !== user?.email;

  const submit = () => {
    setError("");
    if (!ready) return;
    if (lend) {
      lendMutation.mutate({
        item_name: itemName.trim(),
        item_photo: photo || "",
        tag: "other",
        borrower_name: person.name,
        borrower_email: person.email,
        due_date: backBy,
        condition_at_loan: "good",
        notes: note.trim(),
      });
    } else {
      borrowMutation.mutate({
        requester_name: user?.full_name || "Me",
        requester_email: user?.email,
        lender_name: person.name,
        lender_email: person.email,
        item_name: itemName.trim(),
        item_description: "",
        requested_from_date: format(new Date(), "yyyy-MM-dd"),
        requested_to_date: backBy,
        message: note.trim(),
        status: "pending",
      });
    }
  };

  const seg = (on) =>
    `px-6 h-11 rounded-full text-[15px] font-bold transition ${on ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`;

  return (
    <div className="min-h-full flex flex-col bg-card">
      <div className="safe-area-top px-4 flex items-center justify-between">
        <Link to="/" aria-label="Close" className="w-11 h-11 rounded-full flex items-center justify-center">
          <X className="w-6 h-6" />
        </Link>
        <div className="flex bg-muted/70 rounded-full p-1">
          <button type="button" className={seg(lend)} onClick={() => setMode("lend")}>Lend</button>
          <button type="button" className={seg(!lend)} onClick={() => setMode("borrow")}>Borrow</button>
        </div>
        <div className="w-11" />
      </div>

      <div className="px-6 pt-8 flex flex-col items-center gap-3">
        {lend && <PhotoCircle value={photo} onChange={setPhoto} />}
        <label htmlFor="item-name" className="sr-only">Item name</label>
        <input
          id="item-name"
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          placeholder={lend ? "What are you lending?" : "What do you need?"}
          className="w-full bg-transparent text-center text-[30px] font-extrabold tracking-tight outline-none placeholder:text-muted-foreground/60"
          autoComplete="off"
        />
      </div>

      <div className="px-6 pt-8 space-y-7">
        <PersonPicker
          userEmail={user?.email}
          value={person}
          onChange={setPerson}
          label={lend ? "Lending to" : "Borrowing from"}
        />
        <BackByPicker value={backBy} onChange={setBackBy} />
        {showNote ? (
          <textarea
            aria-label="Note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a note (optional)"
            className="w-full min-h-[72px] rounded-2xl bg-muted/50 p-3 text-sm outline-none"
          />
        ) : (
          <button type="button" onClick={() => setShowNote(true)} className="text-sm font-semibold text-primary min-h-11">
            + Add a note
          </button>
        )}
      </div>

      <div className="flex-1" />

      <div className="px-6 pt-6 pb-8">
        {error && <p className="text-sm text-destructive text-center mb-3">{error}</p>}
        <button
          type="button"
          onClick={submit}
          disabled={!ready || pending}
          className="w-full h-[60px] rounded-full bg-primary text-primary-foreground text-lg font-extrabold disabled:opacity-40 flex items-center justify-center"
        >
          {pending ? (
            <span className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
          ) : person ? (
            lend ? `Lend to ${firstName}` : `Ask ${firstName}`
          ) : lend ? "Lend it" : "Ask to borrow"}
        </button>
        <p className="mt-3 text-center text-[13px] text-muted-foreground">
          {lend ? "They get a note and confirm it in the app." : "They get a note and can say yes or no."}
        </p>
      </div>
      <UpgradeSheet open={upgradeOpen} onOpenChange={setUpgradeOpen} reason={upgradeReason} />
    </div>
  );
}
