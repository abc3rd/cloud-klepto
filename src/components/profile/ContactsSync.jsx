import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { Users, RefreshCw, AtSign, UserPlus, Loader2, Send, Trash2, Smartphone, ChevronRight } from "lucide-react";
import { toast } from "@/components/ui/use-toast";

// Cash App-style contacts: import device contacts (via the Contacts Picker API),
// auto-match them to registered Cloud Klepto users by email, and invite the rest.
// Device import gracefully falls back to manual email entry where unsupported.
export default function ContactsSync({ user }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [manual, setManual] = useState({ name: "", email: "" });
  const [adding, setAdding] = useState(false);

  const { data: contacts = [] } = useQuery({
    queryKey: ["contacts"],
    queryFn: () => base44.entities.ContactEntry.list("-updated_date", 300),
    enabled: !!user?.email,
  });

  const supported =
    typeof navigator !== "undefined" &&
    "contacts" in navigator &&
    typeof navigator.contacts.select === "function";

  const resolveEmails = async (emails) => {
    const list = emails.filter(Boolean);
    if (!list.length) return {};
    const res = await base44.functions.invoke("resolveKleptokontact", { emails: list });
    return res?.data?.map || {};
  };

  const upsertContacts = async (incoming, source) => {
    const existingByEmail = {};
    contacts.forEach((c) => { if (c.email) existingByEmail[c.email.toLowerCase()] = c; });
    const emails = incoming.map((c) => c.email);
    const map = await resolveEmails(emails);
    const toCreate = [];
    const toUpdate = [];
    for (const c of incoming) {
      const email = (c.email || "").toLowerCase().trim();
      if (!email) continue;
      const rec = map[email] || {};
      const on_klepto = !!(rec.kleptokontact || rec.full_name);
      const kleptokontact = rec.kleptokontact || null;
      const ex = existingByEmail[email];
      if (ex) {
        toUpdate.push({ id: ex.id, on_klepto, kleptokontact, name: c.name || ex.name });
      } else {
        toCreate.push({ owner_email: user.email, name: c.name || "", email, on_klepto, kleptokontact, source });
      }
    }
    if (toCreate.length) await base44.entities.ContactEntry.bulkCreate(toCreate);
    if (toUpdate.length) await base44.entities.ContactEntry.bulkUpdate(toUpdate);
    qc.invalidateQueries({ queryKey: ["contacts"] });
    return toCreate.length + toUpdate.length;
  };

  const syncDevice = async () => {
    if (!supported) {
      toast({ title: "Device contacts unsupported here", description: "Add a contact by email instead.", variant: "destructive" });
      setShowAdd(true);
      return;
    }
    setBusy(true);
    try {
      const selected = await navigator.contacts.select(["name", "email"], { multiple: true });
      const incoming = selected
        .map((c) => ({
          name: Array.isArray(c.name) ? c.name.join(" ") : c.name || "",
          email: Array.isArray(c.email) ? c.email[0] : c.email || "",
        }))
        .filter((c) => c.email);
      if (!incoming.length) { toast({ title: "No contacts with emails selected" }); }
      else {
        const n = await upsertContacts(incoming, "device");
        toast({ title: `Synced ${incoming.length} contact${incoming.length > 1 ? "s" : ""}`, description: `${n} ${n === 1 ? "update" : "updates"}` });
      }
    } catch (e) {
      toast({ title: "Sync cancelled", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  };

  const reSync = async () => {
    setBusy(true);
    try {
      const n = await upsertContacts(contacts.map((c) => ({ name: c.name, email: c.email })), "device");
      toast({ title: "Re-synced contacts", description: `${n} ${n === 1 ? "update" : "updates"}` });
    } catch (e) {
      toast({ title: "Re-sync failed", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  };

  const addManual = async (e) => {
    e.preventDefault();
    const email = manual.email.toLowerCase().trim();
    if (!email) return;
    setAdding(true);
    try {
      const map = await resolveEmails([email]);
      const rec = map[email] || {};
      await base44.entities.ContactEntry.create({
        owner_email: user.email,
        name: manual.name,
        email,
        on_klepto: !!(rec.kleptokontact || rec.full_name),
        kleptokontact: rec.kleptokontact || null,
        source: "manual",
      });
      setManual({ name: "", email: "" });
      setShowAdd(false);
      qc.invalidateQueries({ queryKey: ["contacts"] });
      toast({ title: "Contact added" });
    } catch (e) {
      toast({ title: "Could not add contact", description: e.message, variant: "destructive" });
    } finally { setAdding(false); }
  };

  const invite = async (c) => {
    try {
      await base44.functions.invoke("inviteUnregisteredUser", { email: c.email, role: "user" });
      toast({ title: `Invite sent to ${c.email}` });
    } catch (e) {
      toast({ title: "Invite failed", description: e.message, variant: "destructive" });
    }
  };

  const remove = async (c) => {
    await base44.entities.ContactEntry.delete(c.id);
    qc.invalidateQueries({ queryKey: ["contacts"] });
  };

  const onKlepto = contacts.filter((c) => c.on_klepto);
  const offKlepto = contacts.filter((c) => !c.on_klepto);

  const Row = ({ c }) => (
    <div className="flex items-center gap-3 py-3">
      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
        {c.on_klepto ? <AtSign className="w-4 h-4" /> : (c.name?.charAt(0)?.toUpperCase() || "?")}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate">{c.on_klepto && c.kleptokontact ? `@${c.kleptokontact}` : (c.name || c.email)}</p>
        <p className="text-xs text-muted-foreground truncate">{c.email}</p>
      </div>
      {c.on_klepto ? (
        <Link to={`/peer/${encodeURIComponent(c.email)}`} className="flex items-center gap-1 text-xs font-semibold text-primary px-2 py-1.5 rounded-lg hover:bg-primary/10 tap-target">
          View <ChevronRight className="w-3 h-3" />
        </Link>
      ) : (
        <Button size="sm" variant="outline" className="h-8 rounded-lg text-xs gap-1" onClick={() => invite(c)}>
          <Send className="w-3 h-3" /> Invite
        </Button>
      )}
      <button onClick={() => remove(c)} className="text-muted-foreground hover:text-destructive p-1.5 tap-target" aria-label="Remove contact">
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  return (
    <Card className="border-border/50 overflow-hidden">
      <div className="flex items-center gap-3 p-4 pb-2">
        <div className="w-9 h-9 rounded-2xl bg-primary/10 flex items-center justify-center">
          <Users className="w-4 h-4 text-primary" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold">Contacts</p>
          <p className="text-xs text-muted-foreground">
            {onKlepto.length} on Cloud Klepto{offKlepto.length ? ` · ${offKlepto.length} to invite` : ""}
          </p>
        </div>
        {contacts.length > 0 && (
          <button onClick={reSync} disabled={busy} className="text-muted-foreground hover:text-primary p-1.5 tap-target" aria-label="Re-sync contacts">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          </button>
        )}
      </div>

      <div className="px-4 pb-2 flex gap-2">
        <Button type="button" onClick={syncDevice} disabled={busy} variant="outline" className="flex-1 h-11 rounded-xl text-xs font-semibold gap-2">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4" />}
          {supported ? "Sync from device" : "Add contacts"}
        </Button>
        <Button type="button" onClick={() => setShowAdd((s) => !s)} variant="outline" className="h-11 rounded-xl text-xs font-semibold gap-2">
          <UserPlus className="w-4 h-4" /> Manual
        </Button>
      </div>

      {showAdd && (
        <form onSubmit={addManual} className="px-4 pb-3 space-y-2">
          <Input placeholder="Name (optional)" value={manual.name} onChange={(e) => setManual((p) => ({ ...p, name: e.target.value }))} className="h-11 rounded-xl bg-muted/50 border-0 text-sm" />
          <Input type="email" required placeholder="Email" value={manual.email} onChange={(e) => setManual((p) => ({ ...p, email: e.target.value }))} className="h-11 rounded-xl bg-muted/50 border-0 text-sm" />
          <Button type="submit" disabled={adding} className="w-full h-10 rounded-xl gap-2">
            {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />} Add contact
          </Button>
        </form>
      )}

      <div className="px-4 pb-3 divide-y divide-border/40">
        {contacts.length === 0 && !showAdd && (
          <p className="text-center text-xs text-muted-foreground py-6">
            No contacts yet. Sync from your device or add one manually — we'll show who's already on Cloud Klepto.
          </p>
        )}
        {onKlepto.map((c) => <Row key={c.id} c={c} />)}
        {offKlepto.length > 0 && onKlepto.length > 0 && (
          <div className="pt-2 pb-1"><Badge variant="outline" className="text-[10px] text-muted-foreground">Not on Cloud Klepto</Badge></div>
        )}
        {offKlepto.map((c) => <Row key={c.id} c={c} />)}
      </div>
    </Card>
  );
}