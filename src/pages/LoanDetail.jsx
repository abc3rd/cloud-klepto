import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Package, Calendar, User, Clock, Camera,
  RotateCcw, AlertTriangle, ShieldX, CheckCircle, CalendarClock, RefreshCw, DollarSign
} from "lucide-react";
import MobileHeader from "../components/layout/MobileHeader";
import { motion } from "framer-motion";
import { differenceInDays, parseISO, format } from "date-fns";
import StatusBadge from "../components/loans/StatusBadge";
import { Badge } from "@/components/ui/badge";
import SmartPhotoCapture from "../components/loans/SmartPhotoCapture";
import ItemHistoryLog from "../components/loans/ItemHistoryLog";
import ExtensionRequest from "../components/loans/ExtensionRequest";
import ConvertToLease from "../components/loans/ConvertToLease";
import PaymentPanel from "../components/loans/PaymentPanel";
import PeerLedger from "../components/loans/PeerLedger";
import { recordLedgerEvent } from "../hooks/useLedger";
import { Skeleton } from "@/components/ui/skeleton";
import { useHandleMap, displayParty } from "@/hooks/useHandleMap";

export default function LoanDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [showReturnForm, setShowReturnForm] = useState(false);
  const [showExtension, setShowExtension] = useState(false);
  const [showLease, setShowLease] = useState(false);
  const [returnPhoto, setReturnPhoto] = useState(null);
  const [returnCondition, setReturnCondition] = useState("good");

  useEffect(() => {
    base44.auth.me().then(setUser);
  }, []);

  const { data: loan, isLoading } = useQuery({
    queryKey: ["loan", id],
    queryFn: async () => {
      const items = await base44.entities.LoanItem.filter({ id });
      return items[0];
    },
  });

  const { data: allLoans = [] } = useQuery({
    queryKey: ["loans"],
    queryFn: () => base44.entities.LoanItem.list("-created_date", 200),
  });

  const { data: handleMap = {} } = useHandleMap(
    loan ? [loan.lender_email, loan.borrower_email] : []
  );

  const updateMutation = useMutation({
    mutationFn: ({ data }) => base44.functions.invoke("updateLoan", { loan_id: id, changes: data }).then((r) => r.data.loan),
    onMutate: async ({ data }) => {
      await queryClient.cancelQueries({ queryKey: ["loan", id] });
      const previous = queryClient.getQueryData(["loan", id]);
      queryClient.setQueryData(["loan", id], (old) => old ? { ...old, ...data } : old);
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(["loan", id], context.previous);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["loan", id] });
      queryClient.invalidateQueries({ queryKey: ["loans"] });
      setShowReturnForm(false);
    },
  });

  if (isLoading) {
    return (
      <div className="px-5 safe-area-top space-y-4">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
      </div>
    );
  }

  if (!loan) {
    return (
      <div className="px-5 safe-area-top text-center">
        <p className="text-muted-foreground">Loan not found</p>
      </div>
    );
  }

  const lenderDisplay = displayParty(handleMap[loan.lender_email]?.kleptokontact, loan.lender_name, loan.lender_email);
  const borrowerDisplay = displayParty(handleMap[loan.borrower_email]?.kleptokontact, loan.borrower_name, loan.borrower_email);

  const isLender = loan.lender_email === user?.email;
  const daysLoaned = differenceInDays(
    loan.return_date ? parseISO(loan.return_date) : new Date(),
    parseISO(loan.loan_date)
  );
  const daysUntilDue = differenceInDays(parseISO(loan.due_date), new Date());
  const isOverdue = daysUntilDue < 0 && loan.status === "active";

  const handleReturn = () => {
    updateMutation.mutate({
      data: {
        status: "return_pending",
        return_photo: returnPhoto,
        return_date: format(new Date(), "yyyy-MM-dd"),
        condition_at_return: returnCondition,
      },
    }, {
      onSuccess: () => {
        if (returnPhoto) base44.analytics.track({ eventName: "return_photo_uploaded" });
        recordLedgerEvent({
          loan,
          event_type: "return_submitted",
          event_detail: `Returned in ${returnCondition.replace("_", " ")} condition`,
          requires_confirmation: true,
        });
      },
    });
  };

  const handleConfirmReturn = () => {
    updateMutation.mutate({ data: { status: "returned" } }, {
      onSuccess: () => recordLedgerEvent({
        loan,
        event_type: "return_confirmed",
        event_detail: `Lender confirmed receipt of "${loan.item_name}"`,
        requires_confirmation: false,
      }),
    });
  };

  const handleRequestBack = () => {
    updateMutation.mutate({ data: { status: "requested_back" } }, {
      onSuccess: () => recordLedgerEvent({
        loan,
        event_type: "return_submitted",
        event_detail: `Lender requested "${loan.item_name}" back`,
        requires_confirmation: true,
      }),
    });
  };

  const handleMarkLost = () => {
    updateMutation.mutate({ data: { status: "lost" } }, {
      onSuccess: () => recordLedgerEvent({
        loan,
        event_type: "marked_lost",
        event_detail: `"${loan.item_name}" marked as lost`,
        requires_confirmation: true,
      }),
    });
  };

  const handleMarkStolen = () => {
    updateMutation.mutate({ data: { status: "stolen" } }, {
      onSuccess: () => recordLedgerEvent({
        loan,
        event_type: "marked_stolen",
        event_detail: `"${loan.item_name}" marked as stolen`,
        requires_confirmation: true,
      }),
    });
  };

  return (
    <div className="px-5 pb-4">
      <MobileHeader title="Loan Details" />

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
        {/* Item Hero */}
        <Card className="overflow-hidden border-border/50">
          <div className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold">{loan.item_name}</h2>
                {loan.item_description && (
                  <p className="text-sm text-muted-foreground mt-1">{loan.item_description}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {loan.is_lease && (
                  <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30 font-semibold text-xs px-2.5 py-1">
                    Lease
                  </Badge>
                )}
                <StatusBadge status={isOverdue ? "overdue" : loan.status} />
              </div>
            </div>
          </div>
        </Card>

        {/* Details */}
        <Card className="p-5 space-y-4 border-border/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center">
              <User className="w-4 h-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Lender</p>
              <p className="text-sm font-semibold">{lenderDisplay}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center">
              <User className="w-4 h-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Borrower</p>
              <p className="text-sm font-semibold">{borrowerDisplay}</p>
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Loaned</p>
                <p className="text-sm font-medium">{format(parseISO(loan.loan_date), "MMM d, yyyy")}</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Due</p>
                <p className={`text-sm font-medium ${isOverdue ? "text-destructive" : ""}`}>
                  {format(parseISO(loan.due_date), "MMM d, yyyy")}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Days Loaned</p>
              <p className="text-sm font-medium">{daysLoaned} days</p>
            </div>
          </div>

          {loan.condition_at_loan && (
            <div className="flex items-center gap-2.5">
              <Package className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Condition at Loan</p>
                <p className="text-sm font-medium capitalize">{loan.condition_at_loan.replace("_", " ")}</p>
              </div>
            </div>
          )}

          {loan.notes && (
            <>
              <Separator />
              <div>
                <p className="text-xs text-muted-foreground mb-1">Notes</p>
                <p className="text-sm">{loan.notes}</p>
              </div>
            </>
          )}
        </Card>

        {/* Photos & Verification */}
        <Card className="overflow-hidden border-border/50">
          <div className="p-4 pb-2 flex items-center gap-2">
            <Camera className="w-4 h-4 text-primary" />
            <p className="text-sm font-semibold">Photos & Verification</p>
          </div>
          {loan.item_photo ? (
            <div>
              <p className="text-xs text-muted-foreground px-4 pb-1">Item Photo</p>
              <img src={loan.item_photo} alt={loan.item_name} className="w-full h-48 object-cover" />
            </div>
          ) : (
            <div className="px-4 pb-3">
              <p className="text-xs text-muted-foreground italic">No item photo uploaded</p>
            </div>
          )}
          {loan.return_photo && (
            <div className="mt-2">
              <p className="text-xs text-muted-foreground px-4 pb-1">Return Photo</p>
              <img src={loan.return_photo} alt="Return confirmation" className="w-full h-48 object-cover" />
              {loan.condition_at_return && (
                <div className="p-4 pt-2">
                  <p className="text-xs text-muted-foreground">
                    Returned in <span className="font-medium capitalize">{loan.condition_at_return.replace("_", " ")}</span> condition
                  </p>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Return Form */}
        {showReturnForm && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}>
            <Card className="p-5 space-y-4 border-primary/30">
              <h3 className="font-semibold flex items-center gap-2">
                <Camera className="w-4 h-4 text-primary" />
                Return Confirmation
              </h3>
              <SmartPhotoCapture onPhotoTaken={setReturnPhoto} />
              {!returnPhoto && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Camera className="w-3 h-3" /> Adding a photo is recommended but optional
                </p>
              )}
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Return Condition</Label>
                <Select value={returnCondition} onValueChange={setReturnCondition}>
                  <SelectTrigger className="h-12 rounded-xl bg-muted/50 border-0">
                    <SelectValue>{ { new: "New", like_new: "Like New", good: "Good", fair: "Fair", poor: "Poor" }[returnCondition] }</SelectValue>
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
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setShowReturnForm(false)}>
                  Cancel
                </Button>
                <Button
                  className="flex-1 rounded-xl bg-primary hover:bg-primary/90 gap-2"
                  onClick={handleReturn}
                  disabled={updateMutation.isPending}
                >
                  <CheckCircle className="w-4 h-4" />
                  Submit Return
                </Button>
              </div>
            </Card>
          </motion.div>
        )}

        {/* Action Buttons */}
        {loan.status === "active" && (
          <div className="space-y-3">
            {!isLender && !showReturnForm && (
              <Button
                className="w-full h-14 rounded-2xl text-base font-semibold bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25 gap-2"
                onClick={() => setShowReturnForm(true)}
              >
                <RotateCcw className="w-4 h-4" />
                Return Item
              </Button>
            )}
            {!isLender && !showReturnForm && !showExtension && (
              <Button
                variant="outline"
                className="w-full h-12 rounded-2xl font-semibold gap-2 border-primary/30 text-primary"
                onClick={() => setShowExtension(true)}
              >
                <CalendarClock className="w-4 h-4" />
                Request Extension
              </Button>
            )}
            {showExtension && (
              <ExtensionRequest loan={loan} onClose={() => setShowExtension(false)} />
            )}

            {isLender && (
              <Button
                className="w-full h-14 rounded-2xl text-base font-semibold bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25 gap-2"
                onClick={() => setShowReturnForm(true)}
                disabled={updateMutation.isPending}
              >
                <RotateCcw className="w-4 h-4" />
                Mark as Returned
              </Button>
            )}
            {isLender && (
              <Button
                variant="outline"
                className="w-full h-12 rounded-2xl font-semibold gap-2 border-primary/30 text-primary"
                onClick={handleRequestBack}
                disabled={updateMutation.isPending}
              >
                <AlertTriangle className="w-4 h-4" />
                Request Item Back
              </Button>
            )}

            {isLender && (
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1 h-12 rounded-2xl font-semibold gap-2 border-destructive/30 text-destructive"
                  onClick={handleMarkLost}
                  disabled={updateMutation.isPending}
                >
                  <AlertTriangle className="w-4 h-4" />
                  Mark Lost
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 h-12 rounded-2xl font-semibold gap-2 border-destructive/30 text-destructive"
                  onClick={handleMarkStolen}
                  disabled={updateMutation.isPending}
                >
                  <ShieldX className="w-4 h-4" />
                  Mark Stolen
                </Button>
              </div>
            )}
          </div>
        )}

        {loan.status === "requested_back" && !isLender && !showReturnForm && (
          <Card className="p-4 border-orange-500/30 bg-orange-500/5">
            <p className="text-sm font-medium text-orange-600 mb-3">
              The lender has requested this item back.
            </p>
            <Button
              className="w-full h-12 rounded-2xl font-semibold bg-primary hover:bg-primary/90 gap-2"
              onClick={() => setShowReturnForm(true)}
            >
              <RotateCcw className="w-4 h-4" />
              Return Item Now
            </Button>
          </Card>
        )}

        {/* Payments & Lease */}
        <PaymentPanel loan={loan} currentUserEmail={user?.email} />

        {/* Convert to Lease (lender only, active loans) */}
        {isLender && loan.status === "active" && !showLease && (
          <Button
            variant="outline"
            className="w-full h-12 rounded-2xl font-semibold gap-2 border-primary/30 text-primary"
            onClick={() => setShowLease(true)}
          >
            <RefreshCw className="w-4 h-4" />
            Convert to Lease
          </Button>
        )}
        {showLease && (
          <ConvertToLease loan={loan} onClose={() => setShowLease(false)} />
        )}

        {/* Peer Trade Ledger */}
        {loan.lender_email && loan.borrower_email && (
          <PeerLedger
            lenderEmail={loan.lender_email}
            borrowerEmail={loan.borrower_email}
            lenderName={loan.lender_name}
            borrowerName={loan.borrower_name}
            currentUserEmail={user?.email}
          />
        )}

        {/* Item History */}
        <ItemHistoryLog allLoans={allLoans} currentLoanId={id} itemName={loan.item_name} />

        {loan.status === "return_pending" && isLender && (
          <Button
            className="w-full h-14 rounded-2xl text-base font-semibold bg-emerald-600 hover:bg-emerald-700 shadow-lg gap-2"
            onClick={handleConfirmReturn}
            disabled={updateMutation.isPending}
          >
            <CheckCircle className="w-4 h-4" />
            Confirm Return Received
          </Button>
        )}
      </motion.div>
    </div>
  );
}