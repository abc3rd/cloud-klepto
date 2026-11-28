import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X, ArrowUpDown } from "lucide-react";
import { format } from "date-fns";
import { recordLedgerEvent } from "../hooks/useLedger";
import PersonPicker from "../components/simple/PersonPicker";
import BackByPicker, { defaultBackBy } from "../components/simple/BackByPicker";
import PhotoCircle from "../components/simple/PhotoCircle";
import { toast } from "@/components/ui/use-toast";

// A trade is a LoanItem with kind "trade": I (lender_*) give item_name, they (borrower_*) give trade_item_name.
// Items only, no money. The record's RLS only lets me create it with my own email as lender.
async function createTrade(user, d) {
  const today = format(new Date(), "yyyy-MM-dd");
  const me = user?.full_name || "Me";
  const trade = await base44.entities.LoanItem.create({
    kind: "trade",
    item_name: d.item_name,
    item_photo: d.item_photo || "",
    trade_item_name: d.trade_item_name,
    trade_item_photo: d.trade_item_photo || "",
    keep_for_good: d.keep_for_good,
    tag: "other",
    lender_email: user.email,
    lender_name: me,
    borrower_email: d.other_email,
    borrower_name: d.other_name,
    status: d.keep_for_good ? "returned" : "active",
    loan_date: today,
    due_date: d.keep_for_good ? today : d.due_date,
    ...(d.keep_for_good ? { return_date: today } : {}),
    condition_at_loan: "good",
    notes: "",
  });
  const when = d.keep_for_good ? "Keep for good" : `Swap back by ${d.due_date}`;
  base44.integrations.Core.SendEmail({
    to: d.other_email,
    subject: `Trade from ${me}: "${d.item_name}" for your "${d.trade_item_name}"`,
    body: `Hi ${d.other_name},\n\n${me} logged a trade with you on Cloud Klepto.\n\nThey give: ${d.item_name}\nYou give: ${d.trade_item_name}\n${when}\n\nOpen Cloud Klepto to confirm it. Items only, no money involved.\n\nThanks,\nCloud Klepto`,
  }).catch((e) => console.warn("trade email failed", e));
  base44.functions
    .invoke("sendPushNotification", {
      user_email: d.other_email,
      title: "New trade",
      message: `${me}: "${d.item_name}" for your "${d.trade_item_name}"`,
      url: `/loan/${trade.id}`,
    })
    .catch(() => {});
  return trade;
}

// Swap one item for another. Items only, no money.
export default function Trade() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [person, setPerson] = useState(null);
  const [give, setGive] = useState("");
  const [giveImg, setGiveImg] = useState("");
  const [get, setGet] = useState("");
  const [getImg, setGetImg] = useState("");
  const [keep, setKeep] = useState(false);
  const [backBy, setBackBy] = useState(defaultBackBy());
  const [error, setError] = useState("");

  useEffect(() => {
    base44.auth.me().then(setUser);
  }, []);

  const firstName = person ? (person.name || person.email).split(" ")[0] : "";

  const tradeMutation = useMutation({
    mutationFn: (data) => createTrade(user, data),
    onError: (e) => setError(e.response?.data?.error || e.message || "Couldn't save the trade. Please try again."),
    onSuccess: (trade) => {
      queryClient.invalidateQueries({ queryKey: ["loans"] });
      base44.analytics.track({ eventName: "trade_created" });
      recordLedgerEvent({
        loan: trade,
        event_type: "loan_created",
        event_detail: `Trade: ${trade.item_name} for ${trade.trade_item_name}${trade.keep_for_good ? ", keep for good" : `, swap back by ${trade.due_date}`}`,
        requires_confirmation: true,
      });
      base44.functions
        .invoke("inviteUnregisteredUser", { email: trade.borrower_email, role: "user" })
        .catch((e) => console.warn("invite failed", e));
      toast({ title: `Trade sent to ${firstName}`, description: "They confirm it in the app." });
      navigate(`/loan/${trade.id}`, { replace: true });
    },
  });

  const ready = person?.email && give.trim() && get.trim() && (keep || backBy) && person.email !== user?.email;

  const submit = () => {
    setError("");
    if (!ready) return;
    tradeMutation.mutate({
      other_name: person.name,
      other_email: person.email,
      item_name: give.trim(),
      item_photo: giveImg,
      trade_item_name: get.trim(),
      trade_item_photo: getImg,
      keep_for_good: keep,
      due_date: keep ? format(new Date(), "yyyy-MM-dd") : backBy,
    });
  };

  const card = "rounded-[28px] bg-muted/50 p-4 flex items-center gap-4";
  const choice = (on) => `text-left p-4 rounded-3xl transition ${on ? "bg-foreground text-background" : "bg-muted/70 text-foreground"}`;

  return (
    <div className="min-h-full flex flex-col bg-card">
      <div className="safe-area-top px-4 flex items-center gap-2">
        <Link to="/" aria-label="Close" className="w-11 h-11 rounded-full flex items-center justify-center">
          <X className="w-6 h-6" />
        </Link>
        <h1 className="text-xl font-extrabold">{person ? `Trade with ${firstName}` : "Trade"}</h1>
      </div>

      <div className="px-6 pt-6 space-y-7">
        <PersonPicker userEmail={user?.email} value={person} onChange={setPerson} label="Trading with" />

        <div>
          <div className={card}>
            <PhotoCircle size="sm" value={giveImg} onChange={setGiveImg} label="Photo of what you give" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">You give</p>
              <input
                aria-label="What you give"
                value={give}
                onChange={(e) => setGive(e.target.value)}
                placeholder="Your item"
                className="w-full bg-transparent text-[22px] font-extrabold outline-none placeholder:text-muted-foreground/60"
              />
            </div>
          </div>
          <div className="h-0 flex justify-center relative z-10">
            <span className="-mt-[26px] w-[52px] h-[52px] rounded-full border-[5px] border-card flex items-center justify-center text-white" style={{ background: "#C400C4" }}>
              <ArrowUpDown className="w-5 h-5" strokeWidth={2.6} />
            </span>
          </div>
          <div className={`${card} mt-2.5`}>
            <PhotoCircle size="sm" value={getImg} onChange={setGetImg} label="Photo of what you get" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">You get</p>
              <input
                aria-label="What you get"
                value={get}
                onChange={(e) => setGet(e.target.value)}
                placeholder="Their item"
                className="w-full bg-transparent text-[22px] font-extrabold outline-none placeholder:text-muted-foreground/60"
              />
            </div>
          </div>
        </div>

        <div>
          <p className="text-sm font-bold text-muted-foreground mb-3">How long?</p>
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" className={choice(!keep)} onClick={() => setKeep(false)}>
              <span className="block text-base font-extrabold">Swap back</span>
              <span className="block mt-1 text-[13px] opacity-80">on a set date</span>
            </button>
            <button type="button" className={choice(keep)} onClick={() => setKeep(true)}>
              <span className="block text-base font-extrabold">Keep for good</span>
              <span className="block mt-1 text-[13px] opacity-80">no return date</span>
            </button>
          </div>
        </div>
        {!keep && <BackByPicker label="Swap back by" value={backBy} onChange={setBackBy} />}
      </div>

      <div className="flex-1" />

      <div className="px-6 pt-6 pb-8">
        {error && <p className="text-sm text-destructive text-center mb-3">{error}</p>}
        <button
          type="button"
          onClick={submit}
          disabled={!ready || tradeMutation.isPending}
          className="w-full h-[60px] rounded-full bg-primary text-primary-foreground text-lg font-extrabold disabled:opacity-40 flex items-center justify-center"
        >
          {tradeMutation.isPending ? (
            <span className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
          ) : person ? `Send trade to ${firstName}` : "Send trade"}
        </button>
        <p className="mt-3 text-center text-[13px] text-muted-foreground">Items only. They confirm it in the app.</p>
      </div>
    </div>
  );
}
