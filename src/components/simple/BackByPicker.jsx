import { useState } from "react";
import { addDays, addMonths, format } from "date-fns";

const OPTIONS = [
  { key: "3d", label: "3 days", date: () => addDays(new Date(), 3) },
  { key: "1w", label: "1 week", date: () => addDays(new Date(), 7) },
  { key: "2w", label: "2 weeks", date: () => addDays(new Date(), 14) },
  { key: "1m", label: "1 month", date: () => addMonths(new Date(), 1) },
];

const iso = (d) => format(d, "yyyy-MM-dd");

// Chips for a return date. Calls onChange with a yyyy-MM-dd string.
export default function BackByPicker({ label = "Back by", value, onChange }) {
  const [picked, setPicked] = useState("1w");

  const choose = (opt) => {
    setPicked(opt.key);
    onChange(iso(opt.date()));
  };

  const chip = (on) =>
    `px-4 h-11 rounded-full text-sm font-bold transition ${on ? "bg-foreground text-background" : "bg-muted/70 text-foreground"}`;

  return (
    <div>
      <p className="text-sm font-bold text-muted-foreground mb-3">{label}</p>
      <div className="flex flex-wrap gap-2.5">
        {OPTIONS.map((o) => (
          <button key={o.key} type="button" onClick={() => choose(o)} className={chip(picked === o.key)}>
            {o.label}
          </button>
        ))}
        <label className={`${chip(picked === "pick")} inline-flex items-center cursor-pointer relative`}>
          {picked === "pick" && value ? format(new Date(`${value}T12:00:00`), "MMM d") : "Pick a date"}
          <input
            type="date"
            aria-label="Pick a return date"
            min={iso(new Date())}
            className="absolute inset-0 opacity-0 cursor-pointer"
            onChange={(e) => {
              if (!e.target.value) return;
              setPicked("pick");
              onChange(e.target.value);
            }}
          />
        </label>
      </div>
    </div>
  );
}

export const defaultBackBy = () => iso(addDays(new Date(), 7));
