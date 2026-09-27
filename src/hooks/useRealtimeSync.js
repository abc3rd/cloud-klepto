import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

/**
 * Subscribes to realtime entity events for the core lending entities and
 * invalidates the relevant React Query caches so changes from other devices
 * (or the other party) appear without a manual refresh. Also invalidates on
 * visibility / focus / online so returning to the tab always shows fresh data.
 *
 * Call once from AppLayout.
 */
export default function useRealtimeSync() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const invalidateAll = () => {
      queryClient.invalidateQueries({ queryKey: ["loans"] });
      queryClient.invalidateQueries({ queryKey: ["loan"] });
      queryClient.invalidateQueries({ queryKey: ["requests"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["ratings"] });
    };

    const unsubscribers = [
      base44.entities.LoanItem.subscribe(invalidateAll),
      base44.entities.ItemRequest.subscribe(invalidateAll),
      base44.entities.LeasePayment.subscribe(invalidateAll),
      base44.entities.BorrowerRating.subscribe(invalidateAll),
      base44.entities.TradeLedgerEntry.subscribe(invalidateAll),
    ].filter(Boolean);

    const onVisibility = () => {
      if (document.visibilityState === "visible") invalidateAll();
    };
    const onFocus = () => invalidateAll();
    const onOnline = () => invalidateAll();

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);

    return () => {
      unsubscribers.forEach((unsub) => {
        try { unsub && unsub(); } catch (_e) { /* ignore */ }
      });
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
    };
  }, [queryClient]);
}