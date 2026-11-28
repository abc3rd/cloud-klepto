import { Link } from "react-router-dom";
import { differenceInCalendarDays, parseISO, format } from "date-fns";
import { useHandle, displayParty } from "@/hooks/useHandleMap";

const OPEN = ["active", "return_pending", "requested_back", "overdue"];

// One clean row: item, who it's with, and a due chip.
export function describeLoan(loan, currentUserEmail) {
  const isLender = loan.lender_email === currentUserEmail;
  const isTrade = loan.kind === "trade";
  const open = OPEN.includes(loan.status);
  const days = loan.due_date ? differenceInCalendarDays(parseISO(loan.due_date), new Date()) : 0;
  const overdue = open && days < 0;

  let chip = { text: "", tone: "plain" };
  if (isTrade && loan.keep_for_good) chip = { text: "Kept for good", tone: "trade" };
  else if (loan.status === "returned") chip = { text: isTrade ? "Swapped back" : "Returned", tone: "done" };
  else if (loan.status === "lost") chip = { text: "Lost", tone: "bad" };
  else if (loan.status === "stolen") chip = { text: "Stolen", tone: "bad" };
  else if (loan.status === "return_pending") chip = { text: "Check return", tone: "warn" };
  else if (overdue) chip = { text: `${Math.abs(days)}d late`, tone: "bad" };
  else if (days === 0) chip = { text: "Today", tone: "warn" };
  else if (days === 1) chip = { text: "Tomorrow", tone: "warn" };
  else if (loan.due_date) chip = { text: format(parseISO(loan.due_date), "MMM d"), tone: isTrade ? "trade" : "plain" };

  return { isLender, isTrade, open, days, overdue, chip };
}

const TONES = {
  plain: "bg-muted text-foreground/80",
  warn: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200",
  bad: "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200",
  done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200",
  trade: "bg-fuchsia-100 text-fuchsia-900 dark:bg-fuchsia-500/20 dark:text-fuchsia-200",
};

export default function LoanCard({ loan, currentUserEmail }) {
  const { isLender, isTrade, chip } = describeLoan(loan, currentUserEmail);
  const otherEmail = isLender ? loan.borrower_email : loan.lender_email;
  const otherName = isLender ? loan.borrower_name : loan.lender_name;
  const { handle } = useHandle(otherEmail);
  const other = displayParty(handle, otherName, otherEmail);

  const title = isTrade ? `${isLender ? loan.item_name : loan.trade_item_name} ⇄ ${isLender ? loan.trade_item_name : loan.item_name}` : loan.item_name;
  const who = isTrade ? `Traded with ${other}` : isLender ? `Lent to ${other}` : `Borrowed from ${other}`;

  return (
    <Link to={`/loan/${loan.id}`} className="flex items-center gap-3.5 py-2.5 active:opacity-70">
      <div className={`w-12 h-12 rounded-2xl flex-shrink-0 overflow-hidden flex items-center justify-center font-extrabold text-lg ${isTrade ? "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-500/20 dark:text-fuchsia-200" : "bg-accent text-primary"}`}>
        {loan.item_photo ? (
          <img src={loan.item_photo} alt="" className="w-full h-full object-cover" />
        ) : (
          (loan.item_name || "?").charAt(0).toUpperCase()
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-base font-bold truncate">{title}</p>
        <p className="text-[13px] text-muted-foreground truncate">{who}</p>
      </div>
      {chip.text && (
        <span className={`text-[13px] font-bold px-2.5 py-1.5 rounded-full whitespace-nowrap ${TONES[chip.tone]}`}>{chip.text}</span>
      )}
    </Link>
  );
}
