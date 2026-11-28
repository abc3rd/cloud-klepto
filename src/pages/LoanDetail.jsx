import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, MoreHorizontal, ArrowLeftRight } from "lucide-react";
import { differenceInCalendarDays, parseISO, format, addDays } from "date-fns";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/use-toast";
import ExtensionRequest from "../components/loans/ExtensionRequest";
import PhotoCircle from "../components/simple/PhotoCircle";
import { recordLedgerEvent } from "../hooks/useLedger";
import { useHandleMap, displayParty } from "@/hooks/useHandleMap";

const OPEN = ["active", "return_pending", "requested_back", "overdue"];

export default function LoanDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [panel, setPanel] = useState(null); // "return" | "extend" | "moretime"
  const [returnPhoto, setReturnPhoto] = useState("");
  const [newDue, setNewDue] = useState("");

  useEffect(() => {
    base44.auth.me().then(setUser);
  }, []);

  const { data: loan, isLoading } = useQuery({
    queryKey: ["loan", id],
    queryFn: async () => (await base44.entities.LoanItem.filter({ id }))[0],
  });

  const { data: events = [], refetch: refetchEvents } = useQuery({
    queryKey: ["ledger", id],
    queryFn: () => base44.entities.TradeLedgerEntry.filter({ loan_id: id }),
    enabled: !!id,
  });

  const { data: handleMap = {} } = useHandleMap(loan ? [loan.lender_email, loan.borrower_email] : []);

  const updateMutation = useMutation({
    mutationFn: (changes) => base44.functions.invoke("updateLoan", { loan_id: id, changes }).then((r) => r.data.loan),
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey: ["loan", id] });
      const previous = queryClient.getQueryData(["loan", id]);
      queryClient.setQueryData(["loan", id], (old) => (old ? { ...old, ...changes } : old));
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(["loan", id], ctx.previous);
      toast({ title: "That didn't save", description: "Please try again." });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["loan", id] });
      queryClient.invalidateQueries({ queryKey: ["loans"] });
      setPanel(null);
    },
  });

  const confirmMutation = useMutation({
    mutationFn: (entry_id) => base44.functions.invoke("confirmLedgerEntry", { entry_id }),
    onSuccess: () => {
      refetchEvents();
      toast({ title: "Confirmed" });
    },
  });

  const log = useCallback(
    (event_type, event_detail, requires_confirmation) =>
      recordLedgerEvent({ loan, event_type, event_detail, requires_confirmation }).then(() => refetchEvents()),
    [loan, refetchEvents]
  );

  if (isLoading) {
    return (
      <div className="px-6 safe-area-top space-y-4">
        <Skeleton className="h-28 w-28 mx-auto rounded-[36px]" />
        <Skeleton className="h-8 w-48 mx-auto" />
        <Skeleton className="h-28 rounded-3xl" />
      </div>
    );
  }
  if (!loan) {
    return (
      <div className="px-6 safe-area-top text-center">
        <p className="text-muted-foreground">We couldn't find that item.</p>
      </div>
    );
  }

  const me = user?.email;
  const isLender = loan.lender_email === me;
  const isTrade = loan.kind === "trade";
  const otherEmail = isLender ? loan.borrower_email : loan.lender_email;
  const otherName = isLender ? loan.borrower_name : loan.lender_name;
  const other = displayParty(handleMap[otherEmail]?.kleptokontact, otherName, otherEmail);
  const otherFirst = String(otherName || other).split(" ")[0];
  const open = OPEN.includes(loan.status);
  const days = differenceInCalendarDays(parseISO(loan.due_date), new Date());
  const overdue = open && days < 0;

  const mineName = isTrade ? (isLender ? loan.item_name : loan.trade_item_name) : loan.item_name;
  const theirName = isTrade ? (isLender ? loan.trade_item_name : loan.item_name) : null;
  const title = isTrade ? `${mineName} ⇄ ${theirName}` : loan.item_name;
  const photo = isTrade && !isLender ? loan.trade_item_photo || loan.item_photo : loan.item_photo;

  const subline = isTrade
    ? `Traded with ${other} on ${fmt(loan.loan_date)}`
    : isLender
    ? `Lent to ${other} on ${fmt(loan.loan_date)}`
    : `Borrowed from ${other} on ${fmt(loan.loan_date)}`;

  const myPending = events.find(
    (e) =>
      e.requires_confirmation &&
      ((e.party_a_email === me && !e.confirmed_by_a) || (e.party_b_email === me && !e.confirmed_by_b))
  );

  // --- actions -------------------------------------------------------------
  const today = format(new Date(), "yyyy-MM-dd");

  const gotItBack = () =>
    updateMutation.mutate(
      { status: "returned", return_date: today },
      { onSuccess: () => log("return_confirmed", isTrade ? "Swapped back" : `${loan.lender_name} has it back`, false) }
    );

  const gaveItBack = () =>
    updateMutation.mutate(
      { status: "return_pending", return_date: today, return_photo: returnPhoto || undefined, condition_at_return: "good" },
      { onSuccess: () => log("return_submitted", isTrade ? "Says they swapped back" : "Says they gave it back", true) }
    );

  const remind = async () => {
    updateMutation.mutate(
      { status: "requested_back" },
      { onSuccess: () => log("return_submitted", `${loan.lender_name} asked for "${loan.item_name}" back`, true) }
    );
    try {
      await base44.functions.invoke("sendPushNotification", {
        user_email: loan.borrower_email,
        title: `${loan.lender_name} would like their ${loan.item_name} back`,
        message: `Due ${fmt(loan.due_date)}. Tap to see it.`,
        url: `/loan/${loan.id}`,
      });
    } catch (_e) {
      /* push is best effort */
    }
    toast({ title: `Reminder sent to ${otherFirst}` });
  };

  const giveMoreTime = () => {
    if (!newDue) return;
    updateMutation.mutate(
      { due_date: newDue, status: "active" },
      { onSuccess: () => log("extension_requested", `New date: ${newDue}`, false) }
    );
  };

  const markAs = (status) =>
    updateMutation.mutate(
      { status },
      { onSuccess: () => log(status === "lost" ? "marked_lost" : "marked_stolen", `Marked ${status}`, true) }
    );

  // --- countdown card -------------------------------------------------------
  let big = "";
  let small = "";
  if (isTrade && loan.keep_for_good) {
    big = "For good";
    small = "no swap back";
  } else if (loan.status === "returned") {
    big = isTrade ? "Swapped" : "Back";
    small = loan.return_date ? `on ${fmt(loan.return_date)}` : "";
  } else if (loan.status === "lost" || loan.status === "stolen") {
    big = loan.status === "lost" ? "Lost" : "Stolen";
    small = "marked by the lender";
  } else if (loan.status === "return_pending") {
    big = "Checking";
    small = isLender ? `${otherFirst} says it's back` : `waiting for ${otherFirst} to confirm`;
  } else if (overdue) {
    big = `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"}`;
    small = `late · was due ${fmt(loan.due_date)}`;
  } else {
    big = days === 0 ? "Today" : `${days} day${days === 1 ? "" : "s"}`;
    small = `${days === 0 ? "due back" : "left · due back"} ${format(parseISO(loan.due_date), "EEE, MMM d")}`;
  }

  const primaryBtn = "w-full h-[60px] rounded-full bg-primary text-primary-foreground text-lg font-extrabold disabled:opacity-50";
  const secondaryBtn = "h-[54px] rounded-full border border-border bg-card text-base font-bold disabled:opacity-50";
  const busy = updateMutation.isPending;

  const sortedEvents = [...events].sort((a, b) => String(a.created_date).localeCompare(String(b.created_date)));

  return (
    <div className="pb-8">
      <div className="safe-area-top px-4 flex items-center justify-between">
        <button type="button" aria-label="Back" onClick={() => navigate(-1)} className="w-11 h-11 rounded-full flex items-center justify-center">
          <ChevronLeft className="w-6 h-6" />
        </button>
        {isLender && open && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="More options" className="w-11 h-11 rounded-full flex items-center justify-center">
                <MoreHorizontal className="w-6 h-6" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-2xl">
              <DropdownMenuItem onClick={() => setPanel("moretime")}>Change the date</DropdownMenuItem>
              <DropdownMenuItem onClick={() => markAs("lost")}>Mark as lost</DropdownMenuItem>
              <DropdownMenuItem onClick={() => markAs("stolen")}>Mark as stolen</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <div className="px-6 pt-2 flex flex-col items-center text-center">
        <div className={`w-[120px] h-[120px] rounded-[38px] overflow-hidden flex items-center justify-center text-5xl font-black ${isTrade ? "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-500/20 dark:text-fuchsia-200" : "bg-accent text-primary"}`}>
          {photo ? <img src={photo} alt="" className="w-full h-full object-cover" /> : isTrade ? <ArrowLeftRight className="w-12 h-12" /> : (loan.item_name || "?").charAt(0).toUpperCase()}
        </div>
        <h1 className="mt-4 text-[28px] leading-tight font-extrabold tracking-tight">{title}</h1>
        <p className="mt-1.5 text-[15px] text-muted-foreground">{subline}</p>

        <div className="mt-6 w-full rounded-[28px] bg-card border border-border/60 py-5">
          <p className="text-[52px] leading-[58px] font-black tracking-[-2px]">{big}</p>
          {small && <p className="mt-1 text-[15px] font-semibold text-muted-foreground">{small}</p>}
        </div>
      </div>

      <div className="px-6 pt-5 space-y-2.5">
        {myPending && (
          <div className="p-4 rounded-3xl bg-accent text-accent-foreground">
            <p className="text-[15px] font-bold">{otherFirst} logged this. Is it right?</p>
            <p className="text-[13px] opacity-90 mt-0.5">{myPending.event_detail || "Confirm so you both have the same record."}</p>
            <button
              type="button"
              disabled={confirmMutation.isPending}
              onClick={() => confirmMutation.mutate(myPending.id)}
              className="mt-3 w-full h-11 rounded-full bg-primary text-primary-foreground text-sm font-bold"
            >
              Yes, confirm
            </button>
          </div>
        )}

        {open && isLender && loan.status !== "return_pending" && (
          <>
            <button type="button" className={primaryBtn} disabled={busy} onClick={gotItBack}>
              {isTrade ? "We swapped back" : "I got it back"}
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" className={secondaryBtn} disabled={busy} onClick={remind}>Remind {otherFirst}</button>
              <button type="button" className={secondaryBtn} disabled={busy} onClick={() => setPanel(panel === "moretime" ? null : "moretime")}>More time</button>
            </div>
          </>
        )}

        {loan.status === "return_pending" && isLender && (
          <button type="button" className={primaryBtn} disabled={busy} onClick={gotItBack}>
            Yes, I have it back
          </button>
        )}

        {open && !isLender && loan.status !== "return_pending" && (
          <>
            <button type="button" className={primaryBtn} disabled={busy} onClick={() => setPanel(panel === "return" ? null : "return")}>
              {isTrade ? "We swapped back" : "I gave it back"}
            </button>
            <button type="button" className={`${secondaryBtn} w-full`} disabled={busy} onClick={() => setPanel(panel === "extend" ? null : "extend")}>
              Ask for more time
            </button>
          </>
        )}

        {panel === "return" && (
          <div className="p-4 rounded-3xl bg-muted/50 flex items-center gap-4">
            <PhotoCircle size="sm" value={returnPhoto} onChange={setReturnPhoto} label="Photo of the returned item" />
            <div className="flex-1">
              <p className="text-sm font-bold">Add a photo if you like</p>
              <p className="text-[13px] text-muted-foreground">{otherFirst} confirms they have it.</p>
              <button type="button" disabled={busy} onClick={gaveItBack} className="mt-2 h-10 px-5 rounded-full bg-primary text-primary-foreground text-sm font-bold">
                Send
              </button>
            </div>
          </div>
        )}

        {panel === "extend" && <ExtensionRequest loan={loan} onClose={() => setPanel(null)} />}

        {panel === "moretime" && (
          <div className="p-4 rounded-3xl bg-muted/50 space-y-3">
            <p className="text-sm font-bold">New return date</p>
            <div className="flex flex-wrap gap-2">
              {[7, 14, 30].map((d) => {
                const v = format(addDays(parseISO(loan.due_date), d), "yyyy-MM-dd");
                return (
                  <button key={d} type="button" onClick={() => setNewDue(v)} className={`px-4 h-10 rounded-full text-sm font-bold ${newDue === v ? "bg-foreground text-background" : "bg-card border border-border"}`}>
                    +{d === 30 ? "1 month" : d === 7 ? "1 week" : "2 weeks"}
                  </button>
                );
              })}
              <input type="date" aria-label="Pick a new date" min={today} value={newDue} onChange={(e) => setNewDue(e.target.value)} className="h-10 px-3 rounded-full bg-card border border-border text-sm" />
            </div>
            <button type="button" disabled={!newDue || busy} onClick={giveMoreTime} className="w-full h-11 rounded-full bg-primary text-primary-foreground text-sm font-bold disabled:opacity-40">
              Save new date
            </button>
          </div>
        )}
      </div>

      {sortedEvents.length > 0 && (
        <div className="px-6 pt-7">
          <p className="text-[13px] font-bold uppercase tracking-wide text-muted-foreground mb-2">History</p>
          {sortedEvents.map((e) => (
            <div key={e.id} className="flex items-center gap-3 py-2">
              <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${e.requires_confirmation && !(e.confirmed_by_a && e.confirmed_by_b) ? "bg-amber-500" : "bg-primary"}`} />
              <span className="flex-1 text-[15px] font-semibold">{e.event_detail || e.event_type.replace(/_/g, " ")}</span>
              <span className="text-[13px] text-muted-foreground">{e.event_date ? fmt(e.event_date) : ""}</span>
            </div>
          ))}
        </div>
      )}

      {loan.notes && (
        <div className="px-6 pt-4">
          <p className="text-[13px] font-bold uppercase tracking-wide text-muted-foreground mb-1">Note</p>
          <p className="text-[15px]">{loan.notes}</p>
        </div>
      )}
    </div>
  );
}

function fmt(d) {
  try {
    return format(parseISO(d), "MMM d");
  } catch {
    return d || "";
  }
}
