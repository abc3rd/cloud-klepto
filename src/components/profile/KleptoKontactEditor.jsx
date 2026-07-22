import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AtSign, Check, Loader2, Pencil, X } from "lucide-react";
import { normalizeHandle, isValidFormat, isReserved } from "@/lib/kleptokontact";
import { toast } from "@/components/ui/use-toast";

// Shows the user's @kleptokontact, or a prompt to choose one, with an inline
// editor that re-validates format + availability before saving via updateMe.
export default function KleptoKontactEditor({ user, onUpdated }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [status, setStatus] = useState({ state: "idle" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) return;
    const handle = normalizeHandle(value);
    if (!handle) { setStatus({ state: "idle" }); return; }
    if (!isValidFormat(handle)) { setStatus({ state: "invalid" }); return; }
    if (isReserved(handle)) { setStatus({ state: "reserved" }); return; }
    setStatus({ state: "checking" });
    const t = setTimeout(async () => {
      try {
        const res = await base44.functions.invoke("checkKleptokontact", { handle });
        const r = res?.data || {};
        setStatus({ state: r.available ? "available" : r.reason || "taken" });
      } catch (e) {
        setStatus({ state: "error" });
      }
    }, 450);
    return () => clearTimeout(t);
  }, [value, editing]);

  const statusText = () => {
    switch (status.state) {
      case "available": return { text: "✓ available", cls: "text-emerald-200" };
      case "taken": return { text: "✗ already taken", cls: "text-red-200" };
      case "reserved": return { text: "✗ reserved word", cls: "text-red-200" };
      case "invalid": return { text: "✗ only letters, numbers, underscores (3–20)", cls: "text-red-200" };
      case "checking": return { text: "checking…", cls: "text-white/70" };
      case "error": return { text: "could not check", cls: "text-red-200" };
      default: return null;
    }
  };

  const startEdit = () => { setValue(user?.kleptokontact || ""); setEditing(true); };
  const cancel = () => { setEditing(false); setValue(""); setStatus({ state: "idle" }); };

  const save = async () => {
    const handle = normalizeHandle(value);
    if (!isValidFormat(handle) || isReserved(handle)) return;
    setSaving(true);
    try {
      const res = await base44.functions.invoke("checkKleptokontact", { handle });
      if (!res?.data?.available) {
        setStatus({ state: res?.data?.reason || "taken" });
        setSaving(false);
        return;
      }
      await base44.auth.updateMe({ kleptokontact: handle });
      toast({ title: "KleptoKontact saved", description: `Your handle is @${handle}` });
      onUpdated?.({ ...user, kleptokontact: handle });
      setEditing(false);
      setStatus({ state: "idle" });
    } catch (e) {
      toast({ title: "Could not save", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    const st = statusText();
    const canSave = status.state === "available" && !saving;
    return (
      <div className="bg-white/15 rounded-2xl p-3 backdrop-blur-sm space-y-2 w-full max-w-xs">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/70" />
            <Input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="yourhandle"
              className="pl-9 h-11 bg-white/20 border-white/30 text-white placeholder:text-white/50 focus-visible:ring-white/40"
            />
          </div>
          <Button size="icon" variant="ghost" className="h-11 w-11 text-white hover:bg-white/20" onClick={cancel} disabled={saving}>
            <X className="w-4 h-4" />
          </Button>
        </div>
        {st && <p className={`text-xs ${st.cls}`}>{st.text}</p>}
        <Button className="w-full h-10 rounded-xl bg-white text-primary hover:bg-white/90 gap-2" disabled={!canSave} onClick={save}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Save handle
        </Button>
      </div>
    );
  }

  if (user?.kleptokontact) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 bg-white/15 rounded-full px-3 py-1">
          <AtSign className="w-3 h-3" />
          <span className="text-xs font-semibold">{user.kleptokontact}</span>
        </div>
        <button onClick={startEdit} className="text-white/80 hover:text-white text-xs flex items-center gap-1 tap-target px-2">
          <Pencil className="w-3 h-3" /> Edit
        </button>
      </div>
    );
  }

  // Not set yet — prompt the user to choose one.
  return (
    <button onClick={startEdit}
      className="flex items-center gap-2 bg-white/20 rounded-full px-3 py-1.5 text-xs font-semibold tap-target active:scale-95 transition">
      <AtSign className="w-3.5 h-3.5" /> Choose your KleptoKontact
    </button>
  );
}