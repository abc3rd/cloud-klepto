import { useState } from "react";
import { Camera, Loader2, X } from "lucide-react";
import { base44 } from "@/api/base44Client";

// Big rounded photo button. Uploads the picture and returns its URL.
export default function PhotoCircle({ value, onChange, size = "lg", label = "Add a photo" }) {
  const [busy, setBusy] = useState(false);
  const box = size === "lg" ? "w-28 h-28 rounded-[36px]" : "w-[72px] h-[72px] rounded-[22px]";

  const pickFile = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      onChange(file_url);
    } catch (e) {
      console.warn("photo upload failed", e);
    }
    setBusy(false);
  };

  if (value) {
    return (
      <div className={`relative ${box} overflow-hidden flex-shrink-0`}>
        <img src={value} alt="Item" className="w-full h-full object-cover" />
        <button
          type="button"
          aria-label="Remove photo"
          onClick={() => onChange("")}
          className="absolute top-1 right-1 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <label className={`${box} flex-shrink-0 border-2 border-dashed border-secondary bg-muted/50 flex items-center justify-center cursor-pointer`}>
      {busy ? <Loader2 className="w-7 h-7 animate-spin text-muted-foreground" /> : <Camera className="w-8 h-8 text-muted-foreground" />}
      <span className="sr-only">{label}</span>
      <input type="file" accept="image/*" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} />
    </label>
  );
}
