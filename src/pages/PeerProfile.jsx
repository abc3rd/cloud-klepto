import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { motion, AnimatePresence } from "framer-motion";
import MobileHeader from "../components/layout/MobileHeader";
import LoanCard from "../components/loans/LoanCard";
import PeerTradeHistory from "../components/profile/PeerTradeHistory";
import { Shield, ArrowUpRight, ArrowDownLeft, CheckCircle, AlertTriangle } from "lucide-react";
import { Card } from "@/components/ui/card";
import BorrowerRatings from "../components/profile/BorrowerRatings";
import { useHandle } from "@/hooks/useHandleMap";

export default function PeerProfile() {
  // peerEmail is URL-encoded in the route param
  const { peerEmail } = useParams();
  const decodedEmail = decodeURIComponent(peerEmail);
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("loans");

  useEffect(() => {
    base44.auth.me().then(setUser);
  }, []);

  const { data: loans = [], isLoading } = useQuery({
    queryKey: ["loans"],
    queryFn: () => base44.entities.LoanItem.list("-created_date", 200),
  });

  // All shared loans between the current user and this peer
  const sharedLoans = loans.filter(
    (l) =>
      (l.lender_email === user?.email && l.borrower_email === decodedEmail) ||
      (l.borrower_email === user?.email && l.lender_email === decodedEmail)
  );

  // Derive peer name from any shared loan
  const peerName = sharedLoans.length > 0
    ? (sharedLoans[0].lender_email === decodedEmail
        ? sharedLoans[0].lender_name
        : sharedLoans[0].borrower_name)
    : decodedEmail;

  const { handle: peerHandle } = useHandle(decodedEmail);
  const peerHandleDisplay = peerHandle ? `@${peerHandle}` : decodedEmail;

  const stats = {
    lent: sharedLoans.filter((l) => l.lender_email === user?.email).length,
    borrowed: sharedLoans.filter((l) => l.borrower_email === user?.email).length,
    returned: sharedLoans.filter((l) => l.status === "returned").length,
    issues: sharedLoans.filter((l) => ["lost", "stolen"].includes(l.status)).length,
  };

  return (
    <div className="pb-4">
      {/* Hero */}
      <div className="bg-gradient-to-br from-primary to-[#b800b8] px-5 pb-8 text-white">
        <MobileHeader title="" />
        <div className="flex flex-col items-center gap-3 -mt-2">
          <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center border-2 border-white/30">
            <span className="text-2xl font-black">{peerName?.charAt(0)?.toUpperCase() || "?"}</span>
          </div>
          <div className="text-center">
            <h2 className="text-xl font-bold">{peerName}</h2>
            <p className="text-white/70 text-sm mt-0.5">{peerHandleDisplay}</p>
          </div>
          <div className="flex items-center gap-1.5 mt-1 bg-white/15 rounded-full px-3 py-1">
            <Shield className="w-3 h-3" />
            <span className="text-xs font-semibold">{sharedLoans.length} shared loan{sharedLoans.length !== 1 ? "s" : ""}</span>
          </div>
        </div>
      </div>

      <div className="px-5 -mt-4 space-y-4">
        {/* Stats row */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: "Lent", value: stats.lent, icon: ArrowUpRight, color: "text-primary" },
            { label: "Borrowed", value: stats.borrowed, icon: ArrowDownLeft, color: "text-foreground" },
            { label: "Returned", value: stats.returned, icon: CheckCircle, color: "text-emerald-500" },
            { label: "Issues", value: stats.issues, icon: AlertTriangle, color: "text-destructive" },
          ].map(({ label, value, icon: Icon, color }) => (
            <Card key={label} className="p-3 border-border/50 text-center">
              <Icon className={`w-3.5 h-3.5 mx-auto mb-1 ${color}`} />
              <p className="text-lg font-bold">{value}</p>
              <p className="text-[10px] text-muted-foreground">{label}</p>
            </Card>
          ))}
        </div>

        {/* Tabs */}
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="w-full bg-muted/60 rounded-full p-1 h-auto">
            <TabsTrigger value="loans" className="rounded-full text-xs flex-1 data-[state=active]:bg-card data-[state=active]:shadow-sm">
              Shared Loans
            </TabsTrigger>
            <TabsTrigger value="history" className="rounded-full text-xs flex-1 data-[state=active]:bg-card data-[state=active]:shadow-sm">
              Trade History
            </TabsTrigger>
            <TabsTrigger value="ratings" className="rounded-full text-xs flex-1 data-[state=active]:bg-card data-[state=active]:shadow-sm">
              Ratings
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <AnimatePresence mode="wait">
          {tab === "loans" && (
            <motion.div
              key="loans"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-3"
            >
              {isLoading ? (
                [1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)
              ) : sharedLoans.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No shared loans yet.</p>
              ) : (
                sharedLoans.map((loan) => (
                  <LoanCard key={loan.id} loan={loan} currentUserEmail={user?.email} />
                ))
              )}
            </motion.div>
          )}

          {tab === "history" && user && (
            <motion.div
              key="history"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <PeerTradeHistory
                currentUserEmail={user.email}
                peerEmail={decodedEmail}
                peerName={peerName}
              />
            </motion.div>
          )}

          {tab === "ratings" && user && (
            <motion.div
              key="ratings"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <BorrowerRatings
                currentUser={user}
                returnedLoans={sharedLoans}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}