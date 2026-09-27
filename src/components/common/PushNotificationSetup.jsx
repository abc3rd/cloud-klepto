import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Bell, BellRing, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { pushPermission, ensurePushSubscription, enablePush } from "@/lib/push";

// Home-screen banner. On every launch, if permission is already granted, it
// silently (re)registers this device. Otherwise it offers a one-tap enable.
export default function PushNotificationSetup() {
  const [status, setStatus] = useState(pushPermission());
  const [dismissed, setDismissed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try { if (sessionStorage.getItem("push_dismissed")) setDismissed(true); } catch { /* ignore */ }
    if (pushPermission() === "granted") {
      ensurePushSubscription()
        .then((ok) => setStatus(ok ? "subscribed" : "granted"))
        .catch(() => setStatus("error"));
    }
  }, []);

  const subscribe = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await enablePush();
      setStatus(result === "granted" ? "subscribed" : result);
    } catch (e) {
      setError("Couldn't turn on notifications on this device. Please try again.");
      setStatus("error");
    } finally {
      setLoading(false);
    }
  };

  const dismiss = () => {
    try { sessionStorage.setItem("push_dismissed", "1"); } catch { /* ignore */ }
    setDismissed(true);
  };

  if (dismissed || ["unsupported", "denied", "subscribed"].includes(status)) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="mx-5 mt-4 rounded-2xl bg-primary/10 border border-primary/20 p-4 flex items-start gap-3"
      >
        <div className="w-9 h-9 rounded-xl bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
          <BellRing className="w-4 h-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold">Turn on notifications</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Get alerted when someone lends to you, asks to borrow, returns an item, or a due date is near.
          </p>
          {error && <p className="text-xs text-destructive mt-1">{error}</p>}
          <Button size="sm" className="mt-2.5 h-10 rounded-xl text-sm bg-primary gap-1.5" onClick={subscribe} disabled={loading}>
            {loading
              ? <div className="w-3.5 h-3.5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
              : <Bell className="w-4 h-4" />}
            Turn on
          </Button>
        </div>
        <button onClick={dismiss} aria-label="Dismiss" className="text-muted-foreground hover:text-foreground flex-shrink-0 min-h-11 min-w-11 flex items-center justify-center">
          <X className="w-4 h-4" />
        </button>
      </motion.div>
    </AnimatePresence>
  );
}
