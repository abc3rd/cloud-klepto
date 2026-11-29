import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Cloud, ArrowUpRight, ArrowDownLeft, ArrowLeftRight, Bell, ChevronRight, Check, X } from "lucide-react";
import PullToRefresh from "../components/common/PullToRefresh";
import PushNotificationSetup from "../components/common/PushNotificationSetup";
import UpgradeSheet from "../components/common/UpgradeSheet";
import LoanCard, { describeLoan } from "../components/loans/LoanCard";
import { Skeleton } from "@/components/ui/skeleton";

const OPEN = ["active", "return_pending", "requested_back", "overdue"];

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [ledgerPending, setLedgerPending] = useState([]);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState("");
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(setUser);
  }, []);

  const { data: loans = [], isLoading } = useQuery({
    queryKey: ["loans"],
    queryFn: () => base44.entities.LoanItem.list("-created_date", 200),
  });

  const { data: requests = [] } = useQuery({
    queryKey: ["requests"],
    queryFn: () => base44.entities.ItemRequest.list("-created_date", 100),
  });

  const loadLedger = useCallback(async () => {
    if (!user?.email) return;
    try {
      const [a, b] = await Promise.all([
        base44.entities.TradeLedgerEntry.filter({ party_a_email: user.email }),
        base44.entities.TradeLedgerEntry.filter({ party_b_email: user.email }),
      ]);
      const mine = [...a, ...b].filter(
        (e) =>
          e.requires_confirmation &&
          ((e.party_a_email === user.email && !e.confirmed_by_a) || (e.party_b_email === user.email && !e.confirmed_by_b))
      );
      setLedgerPending([...new Map(mine.map((e) => [e.loan_id, e])).values()]);
    } catch (_e) {
      /* non-blocking */
    }
  }, [user?.email]);

  useEffect(() => {
    loadLedger();
    const unsub = base44.entities.TradeLedgerEntry.subscribe(() => loadLedger());
    return () => unsub();
  }, [loadLedger]);

  const answerMutation = useMutation({
    mutationFn: ({ request_id, action }) => base44.functions.invoke("approveItemRequest", { request_id, action }),
    onError: (e) => {
      if (e.response?.data?.error === "upgrade_required") {
        setUpgradeReason(e.response.data.message);
        setUpgradeOpen(true);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["requests"] });
      queryClient.invalidateQueries({ queryKey: ["loans"] });
    },
  });

  const handleRefresh = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["loans"] }),
      queryClient.invalidateQueries({ queryKey: ["requests"] }),
      loadLedger(),
    ]);
  }, [queryClient, loadLedger]);

  const me = user?.email;
  const mine = loans.filter((l) => l.lender_email === me || l.borrower_email === me);
  const open = mine.filter((l) => OPEN.includes(l.status));
  const outWithFriends = open.filter((l) => l.lender_email === me).length;
  const holding = open.filter((l) => l.borrower_email === me).length;
  const incoming = requests.filter((r) => r.lender_email === me && r.status === "pending");

  // Things that need the user, most urgent first.
  const needs = [];
  const loanById = Object.fromEntries(mine.map((l) => [l.id, l]));
  ledgerPending.forEach((e) => {
    const l = loanById[e.loan_id];
    if (!l || !OPEN.includes(l.status) && l.kind !== "trade") return;
    const other = l.lender_email === me ? l.borrower_name : l.lender_name;
    needs.push({
      key: `c-${e.id}`,
      to: `/loan/${e.loan_id}`,
      title: l.kind === "trade" ? `Confirm the trade with ${first(other)}` : `Confirm: ${l.item_name}`,
      sub: l.kind === "trade" ? `${l.item_name} for ${l.trade_item_name}` : `${first(other)} logged it. Tap to confirm.`,
      tone: "info",
    });
  });
  open.forEach((l) => {
    const { isLender, overdue, days } = describeLoan(l, me);
    const other = first(isLender ? l.borrower_name : l.lender_name);
    const name = l.kind === "trade" ? (isLender ? l.item_name : l.trade_item_name) : l.item_name;
    if (l.status === "return_pending" && isLender) {
      needs.push({ key: `r-${l.id}`, to: `/loan/${l.id}`, title: `${other} says ${name} is back`, sub: "Tap to confirm you have it.", tone: "info" });
    } else if (l.status === "requested_back" && !isLender) {
      needs.push({ key: `b-${l.id}`, to: `/loan/${l.id}`, title: `${other} wants ${name} back`, sub: "Tap when you've returned it.", tone: "warn" });
    } else if (overdue) {
      needs.push({
        key: `o-${l.id}`,
        to: `/loan/${l.id}`,
        title: `${name} is ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} late`,
        sub: isLender ? `${other} has it. Tap to remind them.` : `It goes back to ${other}.`,
        tone: "bad",
      });
    } else if (days <= 1 && l.status === "active") {
      needs.push({
        key: `d-${l.id}`,
        to: `/loan/${l.id}`,
        title: `${name} is due back ${days === 0 ? "today" : "tomorrow"}`,
        sub: isLender ? `${other} has it. Tap to remind them.` : `It goes back to ${other}.`,
        tone: "warn",
      });
    }
  });

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="pb-6">
        <div className="safe-area-top px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cloud className="w-6 h-6 text-primary" strokeWidth={2.4} />
            <span className="text-lg font-extrabold tracking-tight">Cloud Klepto</span>
          </div>
          <Link
            to="/profile"
            aria-label="Your profile"
            className="w-11 h-11 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-extrabold"
          >
            {(user?.full_name || user?.email || "?").charAt(0).toUpperCase()}
          </Link>
        </div>

        <div className="px-6 pt-9 text-center">
          <p className="text-[15px] font-semibold text-muted-foreground">Out with friends</p>
          {isLoading ? (
            <Skeleton className="h-24 w-24 mx-auto my-1 rounded-3xl" />
          ) : (
            <p className="text-[88px] leading-[96px] font-black tracking-[-3px]">{outWithFriends}</p>
          )}
          <p className="text-[15px] text-muted-foreground">
            {outWithFriends === 1 ? "item" : "items"} · {holding} you're holding
          </p>
        </div>

        <div className="px-6 pt-8 grid grid-cols-3 gap-3">
          <Link to="/create" className="h-[92px] rounded-3xl bg-primary text-primary-foreground flex flex-col items-center justify-center gap-2 font-bold active:scale-[0.97] transition">
            <ArrowUpRight className="w-6 h-6" strokeWidth={2.4} />
            Lend
          </Link>
          <Link to="/create?mode=borrow" className="h-[92px] rounded-3xl bg-card border border-border flex flex-col items-center justify-center gap-2 font-bold active:scale-[0.97] transition">
            <ArrowDownLeft className="w-6 h-6 text-primary" strokeWidth={2.4} />
            Borrow
          </Link>
          <Link to="/trade" className="h-[92px] rounded-3xl bg-card border border-border flex flex-col items-center justify-center gap-2 font-bold active:scale-[0.97] transition">
            <ArrowLeftRight className="w-6 h-6" style={{ color: "#C400C4" }} strokeWidth={2.4} />
            Trade
          </Link>
        </div>

        <PushNotificationSetup />

        {(needs.length > 0 || incoming.length > 0) && (
          <div className="px-6 pt-6 space-y-2.5">
            {incoming.map((r) => (
              <div key={r.id} className="p-4 rounded-3xl bg-card border border-border">
                <p className="text-[15px] font-bold">
                  {first(r.requester_name)} wants to borrow your {r.item_name}
                </p>
                <p className="text-[13px] text-muted-foreground mt-0.5">Until {r.requested_to_date}</p>
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <button
                    type="button"
                    disabled={answerMutation.isPending}
                    onClick={() => answerMutation.mutate({ request_id: r.id, action: "approve" })}
                    className="h-11 rounded-full bg-primary text-primary-foreground text-sm font-bold flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" /> Yes, lend it
                  </button>
                  <button
                    type="button"
                    disabled={answerMutation.isPending}
                    onClick={() => answerMutation.mutate({ request_id: r.id, action: "decline" })}
                    className="h-11 rounded-full border border-border text-sm font-bold flex items-center justify-center gap-1.5"
                  >
                    <X className="w-4 h-4" /> No
                  </button>
                </div>
              </div>
            ))}
            {needs.slice(0, 4).map((n) => (
              <Link key={n.key} to={n.to} className={`flex items-center gap-3 p-4 rounded-3xl ${NEED_TONE[n.tone]}`}>
                <Bell className="w-5 h-5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-bold truncate">{n.title}</p>
                  <p className="text-[13px] opacity-90 truncate">{n.sub}</p>
                </div>
                <ChevronRight className="w-4 h-4 flex-shrink-0" />
              </Link>
            ))}
          </div>
        )}

        <div className="px-6 pt-6">
          <p className="text-[13px] font-bold uppercase tracking-wide text-muted-foreground mb-1.5">Out now</p>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 rounded-2xl" />)}
            </div>
          ) : open.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-base font-bold">Nothing out right now</p>
              <p className="text-sm text-muted-foreground mt-1">Tap Lend, Borrow or Trade to log your first item.</p>
            </div>
          ) : (
            <div>
              {open.map((loan) => (
                <LoanCard key={loan.id} loan={loan} currentUserEmail={me} />
              ))}
            </div>
          )}
        </div>
      </div>
      <UpgradeSheet open={upgradeOpen} onOpenChange={setUpgradeOpen} reason={upgradeReason} />
    </PullToRefresh>
  );
}

const NEED_TONE = {
  info: "bg-accent text-accent-foreground",
  warn: "bg-amber-100 text-amber-950 dark:bg-amber-500/15 dark:text-amber-100",
  bad: "bg-red-100 text-red-900 dark:bg-red-500/15 dark:text-red-100",
};

function first(name) {
  return String(name || "Someone").split(" ")[0];
}
