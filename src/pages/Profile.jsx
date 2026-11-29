import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { ChevronRight, ChevronDown } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger
} from "@/components/ui/alert-dialog";
import KleptoKontactEditor from "../components/profile/KleptoKontactEditor";
import SubscriptionCard from "../components/profile/SubscriptionCard";
import { pushPermission, enablePush } from "@/lib/push";

export default function Profile() {
  const [user, setUser] = useState(null);
  const [showPlan, setShowPlan] = useState(false);
  const [push, setPush] = useState(pushPermission());

  useEffect(() => {
    base44.auth.me().then(setUser);
  }, []);

  const qrData = encodeURIComponent(
    JSON.stringify({ id: user?.id, name: user?.full_name, email: user?.email, kleptokontact: user?.kleptokontact })
  );
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&color=10131f&bgcolor=ffffff&data=${qrData}`;

  const turnOnReminders = async () => {
    try {
      const r = await enablePush();
      setPush(r === "granted" ? "granted" : r);
    } catch {
      setPush("error");
    }
  };

  const remindersLabel = push === "granted" ? "On" : push === "denied" ? "Blocked in settings" : push === "unsupported" ? "Email only" : "Turn on";

  const signOut = async () => {
    try {
      const reg = await navigator.serviceWorker?.ready;
      const sub = await reg?.pushManager?.getSubscription();
      if (sub?.endpoint) {
        await base44.functions.invoke("savePushSubscription", { action: "delete", endpoint: sub.endpoint });
      }
    } catch (_e) { /* non-blocking */ }
    base44.auth.logout();
  };

  const row = "flex items-center gap-3 px-5 h-[60px] border-b border-border/60 last:border-b-0 active:bg-muted/40";

  return (
    <div className="pb-6">
      <div className="bg-primary safe-area-top px-6 pb-8 text-white flex flex-col items-center text-center">
        <div className="w-[84px] h-[84px] rounded-full bg-white/20 border-2 border-white/30 flex items-center justify-center text-[34px] font-black">
          {(user?.full_name || user?.email || "?").charAt(0).toUpperCase()}
        </div>
        <p className="mt-3 text-2xl font-extrabold">{user?.full_name || "You"}</p>
        <p className="text-sm text-white/75">{user?.email}</p>
        <div className="mt-2">
          <KleptoKontactEditor user={user} onUpdated={setUser} />
        </div>
      </div>

      <div className="px-6 -mt-4 space-y-4">
        <div className="rounded-[28px] bg-card border border-border/60 p-5 flex items-center gap-4">
          <img src={qrUrl} alt="Your Cloud Klepto code" className="w-24 h-24 rounded-xl bg-white" />
          <div className="flex-1">
            <p className="text-[17px] font-extrabold">Your code</p>
            <p className="text-sm text-muted-foreground leading-5 mt-1">Friends scan it to lend, borrow or trade with you.</p>
            <a href={qrUrl} target="_blank" rel="noreferrer" download="cloud-klepto-code.png" className="inline-block mt-2 text-sm font-bold text-primary min-h-11 leading-[44px]">
              Save code
            </a>
          </div>
        </div>

        <div className="rounded-3xl bg-card border border-border/60 overflow-hidden">
          <button type="button" onClick={push === "granted" ? undefined : turnOnReminders} className={`${row} w-full text-left`}>
            <span className="flex-1 text-base font-semibold">Reminders</span>
            <span className={`text-sm ${push === "granted" ? "text-muted-foreground" : "text-primary font-bold"}`}>{remindersLabel}</span>
          </button>
          <button type="button" onClick={() => setShowPlan((v) => !v)} className={`${row} w-full text-left`}>
            <span className="flex-1 text-base font-semibold">Plan</span>
            <ChevronDown className={`w-[18px] h-[18px] text-muted-foreground transition-transform ${showPlan ? "rotate-180" : ""}`} />
          </button>
          {showPlan && (
            <div className="p-3 border-b border-border/60">
              <SubscriptionCard user={user} onUserUpdated={setUser} />
            </div>
          )}
          <Link to="/privacy" className={row}>
            <span className="flex-1 text-base font-semibold">Privacy</span>
            <ChevronRight className="w-[18px] h-[18px] text-muted-foreground" />
          </Link>
          <Link to="/terms" className={row}>
            <span className="flex-1 text-base font-semibold">Terms</span>
            <ChevronRight className="w-[18px] h-[18px] text-muted-foreground" />
          </Link>
          <Link to="/contact" className={row}>
            <span className="flex-1 text-base font-semibold">Help</span>
            <ChevronRight className="w-[18px] h-[18px] text-muted-foreground" />
          </Link>
        </div>

        <button type="button" onClick={signOut} className="w-full h-[54px] rounded-full border border-border bg-card text-base font-bold">
          Sign out
        </button>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button type="button" className="w-full h-11 text-sm font-semibold text-destructive">
              Delete my account
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent className="rounded-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete your account and all associated data. This action cannot be undone. Your request is sent to our support team at ucp@syncloudconnect.com.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="rounded-xl bg-destructive hover:bg-destructive/90"
                onClick={async () => {
                  await base44.integrations.Core.SendEmail({
                    to: "ucp@syncloudconnect.com",
                    subject: `Account Deletion Request from ${user?.email}`,
                    body: `A deletion request was submitted for account: ${user?.email}. Please contact support to complete the deletion.`,
                  });
                  base44.auth.logout();
                }}
              >
                Delete Account
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <div className="flex justify-center gap-5 pt-1">
          <Link to="/about" className="text-xs text-muted-foreground">About</Link>
        </div>
      </div>
    </div>
  );
}
