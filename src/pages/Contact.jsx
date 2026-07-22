import MobileHeader from "../components/layout/MobileHeader";
import { motion } from "framer-motion";
import { Mail, MessageSquare, Twitter, Github } from "lucide-react";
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
      </motion.div>
    </div>
  );
}