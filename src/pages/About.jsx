import MobileHeader from "../components/layout/MobileHeader";
import { motion } from "framer-motion";
import { Package, Shield, Users, Zap } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Link } from "react-router-dom";

export default function About() {
  return (
    <div className="px-5 pb-8">
      <MobileHeader title="About" />

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 pt-2">
        <div className="space-y-3">
          <h1 className="text-2xl font-bold">About Cloud Klepto</h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Cloud Klepto is a peer-to-peer item lending platform built for people who share stuff — tools,
            gear, books, electronics, and more — with friends, family, and neighbors. We believe owning
            less and sharing more is better for your wallet and the planet.
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Whether you're lending your power drill to a neighbor or borrowing a tent for the weekend,
            Cloud Klepto keeps a clear, mutual record of every transaction. Both parties can track loan
            dates, due dates, return photos, and condition reports — so nothing gets forgotten and
            everyone stays accountable.
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Built for everyday people who trust their network, Cloud Klepto removes the awkwardness from
            lending by turning informal agreements into transparent, documented exchanges. Our peer ledger
            system gives both lender and borrower a shared timeline of every event, from the moment an
            item changes hands to the day it comes back.
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Cloud Klepto is crafted with care by a small team passionate about the sharing economy,
            mobile-first design, and building tools that people actually enjoy using every day.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[
            { icon: Package, title: "Track Everything", desc: "Photos, dates & conditions" },
            { icon: Shield, title: "Mutual Accountability", desc: "Bilateral trade ledger" },
            { icon: Users, title: "Built for Peers", desc: "Friends, family, neighbors" },
            { icon: Zap, title: "Fast & Mobile", desc: "Optimized for your phone" },
          ].map(({ icon: Icon, title, desc }) => (
            <Card key={title} className="p-4 space-y-2 border-border/50">
              <div className="w-8 h-8 rounded-xl bg-accent flex items-center justify-center">
                <Icon className="w-4 h-4 text-primary" />
              </div>
              <p className="text-sm font-semibold">{title}</p>
              <p className="text-xs text-muted-foreground">{desc}</p>
            </Card>
          ))}
        </div>

        <div className="flex justify-center gap-6 pt-2 pb-2 border-t border-border/40 mt-2">
          <Link to="/privacy" className="text-xs text-muted-foreground hover:text-primary transition-colors">Privacy Policy</Link>
          <Link to="/terms" className="text-xs text-muted-foreground hover:text-primary transition-colors">Terms &amp; Conditions</Link>
        </div>
      </motion.div>
    </div>
  );
}