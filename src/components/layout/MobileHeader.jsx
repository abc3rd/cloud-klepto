import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

/**
 * Centralized header for child screens (non-tab pages).
 * Renders a back button that calls navigate(-1). React Router owns the
 * history stack, so the Android hardware back button is handled natively
 * without any manual pushState/popstate wiring.
 */
export default function MobileHeader({ title }) {
  const navigate = useNavigate();

  return (
    <div className="flex items-center gap-3 safe-area-top pb-4 px-5 select-none">
      <Button
        variant="ghost"
        size="icon"
        className="rounded-full min-w-[44px] min-h-[44px]"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft className="w-5 h-5" />
      </Button>
      <h1 className="text-lg font-bold">{title}</h1>
    </div>
  );
}