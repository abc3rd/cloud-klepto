import MobileHeader from "../components/layout/MobileHeader";
import { motion } from "framer-motion";
import { FileText } from "lucide-react";

const SECTION = "space-y-2";
const H2 = "text-base font-bold tracking-tight";
const P = "text-sm text-muted-foreground leading-relaxed";
const LI = "text-sm text-muted-foreground leading-relaxed ml-4 list-disc";

export default function Terms() {
  return (
    <div className="px-5 pb-10">
      <MobileHeader title="Terms & Conditions" />

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 pt-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center">
            <FileText className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Terms &amp; Conditions</h1>
            <p className="text-xs text-muted-foreground">Last updated: July 22, 2026</p>
          </div>
        </div>

        <div className={SECTION}>
          <p className={P}>
            These Terms &amp; Conditions ("Terms") govern your use of the Cloud Klepto app ("the Service")
            operated by Cloud Klepto ("we," "us," or "our"). By creating an account or using the Service, you
            agree to be bound by these Terms. If you do not agree, do not use the Service.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>1. Eligibility</h2>
          <p className={P}>
            You must be at least 13 years old (or the minimum age of digital consent in your jurisdiction)
            and legally able to enter into contracts. By using the Service you represent that you meet these
            requirements.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>2. Your Account</h2>
          <ul className="space-y-1.5">
            <li className={LI}>You are responsible for keeping your account credentials secure and for all activity under your account.</li>
            <li className={LI}>You agree to provide accurate information and to keep it current.</li>
            <li className={LI}>You may delete your account at any time from the Profile screen or by contacting ucp@syncloudconnect.com.</li>
          </ul>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>3. The Service</h2>
          <p className={P}>
            Cloud Klepto is a record-keeping and accountability tool for peer-to-peer item lending. It helps
            you and the other party document loans, due dates, return condition, and payments, and maintain
            a shared trade ledger. Cloud Klepto is <span className="font-medium text-foreground">not</span> a
            party to any loan agreement between you and another user, does not take possession of any item,
            and does not process, hold, or transfer payments between users.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>4. Your Responsibilities</h2>
          <ul className="space-y-1.5">
            <li className={LI}>Use the Service only for lawful lending arrangements with people you trust.</li>
            <li className={LI}>Provide truthful item details, dates, and condition reports.</li>
            <li className={LI}>Return borrowed items on time and in the agreed condition.</li>
            <li className={LI}>Settle any late fees, lease payments, or other amounts directly with the other party; Cloud Klepto only records what you enter.</li>
            <li className={LI}>Obtain consent before sharing another person's contact or location information.</li>
          </ul>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>5. Prohibited Conduct</h2>
          <p className={P}>You agree not to:</p>
          <ul className="space-y-1.5">
            <li className={LI}>Use the Service to lend or borrow illegal, stolen, hazardous, or restricted items.</li>
            <li className={LI}>Misrepresent items, payments, or your identity.</li>
            <li className={LI}>Harass, threaten, or spam other users, including through push notifications.</li>
            <li className={LI}>Attempt to access records you are not a party to, or circumvent security controls.</li>
            <li className={LI}>Use the Service for any commercial lending, debt collection, or regulated financial activity.</li>
          </ul>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>6. Fees &amp; Payments</h2>
          <p className={P}>
            Cloud Klepto does not charge users to track loans. Any late fees, lease payments, or settlements
            are agreed upon and settled directly between you and the other party outside the Service. Amounts
            you record are for your own tracking and accountability and do not create an obligation owed to
            Cloud Klepto.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>7. Trackers &amp; Location</h2>
          <p className={P}>
            If you choose to attach a third-party tracker (such as an AirTag or Tile) to an item, you are
            responsible for complying with that provider's terms and any applicable laws. Sharing URLs and
            manual location notes are provided by you and shared only with the other party to the loan.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>8. Intellectual Property</h2>
          <p className={P}>
            The Service, including its design, name, and software, is owned by Cloud Klepto and protected by
            intellectual property laws. You retain ownership of the item information, photos, and notes you
            submit and grant us a license to use them solely to operate the Service for you and the other
            party.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>9. Disclaimers</h2>
          <p className={P}>
            The Service is provided "as is" and "as available" without warranties of any kind. We do not
            guarantee the accuracy of user-submitted information, the return of any item, or the outcome of
            any lending arrangement. Cloud Klepto is not responsible for the conduct of users or for
            disputes between users.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>10. Limitation of Liability</h2>
          <p className={P}>
            To the maximum extent permitted by law, Cloud Klepto shall not be liable for any indirect,
            incidental, special, or consequential damages, or for any loss of or damage to loaned items,
            arising from your use of the Service or from any lending arrangement between users. Our total
            aggregate liability is limited to the amounts you have paid us, if any.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>11. Indemnification</h2>
          <p className={P}>
            You agree to indemnify and hold Cloud Klepto harmless from claims, damages, and expenses
            arising from your use of the Service, your violation of these Terms, or your lending
            arrangements with other users.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>12. Termination</h2>
          <p className={P}>
            You may stop using the Service and delete your account at any time. We may suspend or terminate
            access if you violate these Terms or if we believe your activity creates risk or legal exposure.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>13. Disputes &amp; Governing Law</h2>
          <p className={P}>
            These Terms are governed by the laws of the jurisdiction in which Cloud Klepto operates, without
            regard to conflict-of-law principles. We will seek to resolve disputes informally first. Any
            formal disputes will be resolved in the competent courts of that jurisdiction.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>14. Changes to These Terms</h2>
          <p className={P}>
            We may revise these Terms from time to time. We will update the "Last updated" date and notify
            you of material changes within the app. Continued use after changes take effect constitutes
            acceptance of the revised Terms.
          </p>
        </div>

        <div className={SECTION}>
          <h2 className={H2}>15. Contact</h2>
          <p className={P}>
            Questions about these Terms can be sent to ucp@syncloudconnect.com.
          </p>
        </div>
      </motion.div>
    </div>
  );
}