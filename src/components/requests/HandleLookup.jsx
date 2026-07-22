import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AtSign, Loader2, Search } from "lucide-react";
import { normalizeHandle, isValidFormat, isReserved } from "@/lib/kleptokontact";

// Look up a Cloud Klepto user by their @handle (resolves to { name, email, kleptokontact })
// via the resolveKleptokontact backend function. Used as an alternative to QR scan / email.
export default function HandleLookup({ onResolved, compact }) {
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const find = async () => {
    setError("");
    const handle = normalizeHandle(value);
    if (!handle) return;
    if (!isValidFormat(handle)) { setError("Only letters, numbers, underscores (3–20)"); return; }
    if (isReserved(handle)) { setError("That handle is reserved"); return; }
    setLoading(true);
    try {
      const res = await base44.functions.invoke("resolveKleptokontact", { handle });
      const u = res?.data?.user;
      if (u) {
        onResolved({ name: u.full_name || u.email, email: u.email, kleptokontact: u.kleptokontact });
        setValue("");
      } else {
        setError("No user with that handle");
      }
    } catch (e) {
      setError(e.message || "Lookup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); find(); } }}
            placeholder="lookup by @handle"
            className={`pl-9 ${compact ? "h-11" : "h-12"} rounded-xl bg-muted/50 border-0 text-sm`}
          />
        </div>
        <Button type="button" variant="outline" className={`${compact ? "h-11" : "h-12"} rounded-xl gap-2`} disabled={loading} onClick={find}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Find
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}