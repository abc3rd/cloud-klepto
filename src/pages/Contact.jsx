import MobileHeader from "../components/layout/MobileHeader";
import { motion } from "framer-motion";
import { Mail, MessageSquare, Twitter, Github, UserX, Clock, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";

const contactMethods = [
  {
    icon: Mail,
    label: "Email Us",
    value: "ucp@syncloudconnect.com",
    href: "mailto:ucp@syncloudconnect.com",
  },
  {
    icon: Twitter,
    label: "Twitter / X",
    value: "@cloudklepto",
    href: "https://twitter.com/cloudklepto",
  },
  {
    icon: Github,
    label: "GitHub",
    value: "github.com/cloudklepto",
    href: "https://github.com/cloudklepto",
  },
];

export default function Contact() {
  return (
    <div className="px-5 pb-8">
      <MobileHeader title="Contact" />

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 pt-2">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">Get in Touch</h1>
          <p className="text-sm text-muted-foreground">
            Have a question, feature request, or just want to say hi? We'd love to hear from you.
          </p>
        </div>

        <div className="space-y-3">
          {contactMethods.map(({ icon: Icon, label, value, href }) => (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer">
              <Card className="p-4 flex items-center gap-4 border-border/50 active:bg-accent transition-colors">
                <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{label}</p>
                  <p className="text-xs text-muted-foreground">{value}</p>
                </div>
              </Card>
            </a>
          ))}
        </div>

        <Card className="p-5 space-y-3 border-primary/20 bg-accent/30">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-primary" />
            <p className="text-sm font-semibold">Response Time</p>
          </div>
          <p className="text-sm text-muted-foreground">
            We typically respond within 24–48 hours on business days. For urgent issues or support needs, email is the fastest way to reach us.
          </p>
        </Card>

        <Card className="p-5 space-y-4 border-destructive/30 bg-destructive/5">
          <div className="flex items-center gap-2">
            <UserX className="w-5 h-5 text-destructive" />
            <h2 className="text-base font-bold tracking-tight">Account Deletion &amp; Data Removal</h2>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            You can request deletion of your Cloud Klepto account and all associated personal data at any
            time. The process is the same whether you request it from within the app or by email, and both
            methods are accepted as valid data-deletion requests.
          </p>

          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <span className="text-xs font-bold text-primary">1</span>
              </div>
              <div>
                <p className="text-sm font-semibold">Send your request</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Email us at <a href="mailto:ucp@syncloudconnect.com?subject=Account%20Deletion%20Request" className="font-medium text-primary underline">ucp@syncloudconnect.com</a> with the subject line "Account Deletion Request," or open Profile → Delete Account in the app. Include the email address registered to your account.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <span className="text-xs font-bold text-primary">2</span>
              </div>
              <div>
                <p className="text-sm font-semibold">We verify your identity</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  To protect your account, we confirm the request comes from the account owner before any data is removed.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <span className="text-xs font-bold text-primary">3</span>
              </div>
              <div>
                <p className="text-sm font-semibold">Your data is deleted</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Once verified, we permanently delete your account, loan records, photos, payment records, ratings, push subscriptions, and contacts within 30 days, except where limited retention is required by law.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Clock className="w-4 h-4 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">
              Most requests are completed within a few days; the maximum processing time is 30 days.
            </p>
          </div>

          <div className="flex items-start gap-2 pt-1">
            <ShieldCheck className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              Deleting your account does not remove records that another user is a party to where retention is
              required to maintain the bilateral trade ledger; those records are anonymized instead.
            </p>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}