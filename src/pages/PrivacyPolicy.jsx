import MobileHeader from "../components/layout/MobileHeader";
import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";

const SECTION = "space-y-2";
const H2 = "text-base font-bold tracking-tight";
const P = "text-sm text-muted-foreground leading-relaxed";
const LI = "text-sm text-muted-foreground leading-relaxed ml-4 list-disc";

export default function PrivacyPolicy() {
  return (
    <div className="px-5 pb-10">
      <MobileHeader title="Privacy Policy" />

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 pt-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Privacy Policy</h1>
            <p className="text-xs text-muted-foreground">Last updated: July 22, 2026</p>
          </div>
        </div>

        <div className={SECTION}>
          <p className={P}>
            Cloud Klepto ("we," "us," or "our") operates a peer-to-peer item lending platform that helps
            you track items you lend to and borrow from people you know. This Privacy Policy explains what
            information we collect, how we use it, and the choices you have. By using the app, you agree to
            the practices described here.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>1. Information We Collect</h2>
          <p className={P}>We collect the following categories of information:</p>
          <ul className="space-y-1.5">
            <li className={LI}><span className="font-medium text-foreground">Account information:</span> your name and email address, used to identify you and match you with lending partners.</li>
            <li className={LI}><span className="font-medium text-foreground">Loan records:</span> item names, descriptions, photos, loan and due dates, return photos, condition reports, notes, and status history for items you lend or borrow.</li>
            <li className={LI}><span className="font-medium text-foreground">Payment records:</span> payment amounts, types, methods, and dates (for example late fees or lease payments) that you choose to record for tracking purposes.</li>
            <li className={LI}><span className="font-medium text-foreground">Tracker information:</span> optional tracker type, sharing URLs, and manual location notes you attach to a loaned item.</li>
            <li className={LI}><span className="font-medium text-foreground">Push notification data:</span> an anonymous device subscription token so we can deliver reminders and alerts, only when you opt in.</li>
            <li className={LI}><span className="font-medium text-foreground">Usage data:</span> standard device and analytics data such as app activity events to help us improve the service.</li>
          </ul>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>2. How We Use Your Information</h2>
          <ul className="space-y-1.5">
            <li className={LI}>To create and manage your loans, requests, and shared trade ledger with the other party.</li>
            <li className={LI}>To send due-date reminders, overdue alerts, and status updates via email and push notifications.</li>
            <li className={LI}>To maintain a bilateral record of lending events so both parties stay accountable.</li>
            <li className={LI}>To provide trust features such as borrower ratings and peer history.</li>
            <li className={LI}>To secure the platform, prevent fraud, and comply with legal obligations.</li>
          </ul>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>3. How We Share Your Information</h2>
          <p className={P}>
            We do not sell your personal information. We share data only as needed to operate the service:
          </p>
          <ul className="space-y-1.5">
            <li className={LI}><span className="font-medium text-foreground">With the other party:</span> the lender or borrower in a specific loan can see the relevant loan details, photos, condition, and payment records for that item.</li>
            <li className={LI}><span className="font-medium text-foreground">Service providers:</span> trusted infrastructure and notification providers that help us host data, send email, and deliver push notifications under appropriate agreements.</li>
            <li className={LI}><span className="font-medium text-foreground">Legal compliance:</span> when required by law, court order, or to protect rights, safety, or property.</li>
          </ul>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>4. Data Retention</h2>
          <p className={P}>
            We keep your loan and ledger records for as long as your account is active and as needed to
            maintain a reliable history of your lending activity. You can request deletion of your account
            and associated data at any time (see Your Rights below), after which we will remove it within a
            reasonable period, except where retention is required by law.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>5. Security</h2>
          <p className={P}>
            Data is transmitted over encrypted HTTPS connections and access to records is governed by
            row-level security rules so users can only access loans and records they are a party to. We use
            authentication tokens to protect sessions and restrict administrative actions. No method of
            transmission or storage is fully secure, but we work to protect your information using reasonable
            safeguards.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>6. Push Notifications</h2>
          <p className={P}>
            Push notifications are optional. If you enable them, we store a device subscription token (not
            message content) to send reminders and alerts. You can disable notifications in your device
            settings at any time, and only users with an active loan contract with you can trigger
            notifications to you.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>7. Your Rights</h2>
          <p className={P}>Depending on where you live, you may have the right to:</p>
          <ul className="space-y-1.5">
            <li className={LI}>Access the personal information we hold about you.</li>
            <li className={LI}>Correct inaccurate information.</li>
            <li className={LI}>Request deletion of your account and associated data.</li>
            <li className={LI}>Opt out of marketing or promotional communications.</li>
          </ul>
          <p className={P}>
            To exercise any of these rights, contact us at admin@cloudklepto.app. Account deletion can also
            be initiated from the Profile screen in the app.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>8. Children's Privacy</h2>
          <p className={P}>
            Cloud Klepto is not intended for children under 13 (or the minimum age required in your
            jurisdiction). We do not knowingly collect personal information from children. If you believe a
            child has provided us information, contact us and we will delete it.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>9. International Users</h2>
          <p className={P}>
            The service is provided from the United States. If you access it from outside the U.S., your
            information may be transferred to and processed in the U.S., where data protection laws may
            differ from those in your country.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>10. Changes to This Policy</h2>
          <p className={P}>
            We may update this Privacy Policy from time to time. We will revise the "Last updated" date above
            and notify you of material changes within the app. Continued use after changes take effect means
            you accept the updated policy.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>11. Contact Us</h2>
          <p className={P}>
            Questions about this Privacy Policy or your data can be sent to admin@cloudklepto.app.
          </p>
        </div>
      </motion.div>
    </div>
  );
}