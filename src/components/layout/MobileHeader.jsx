import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

/**
 * Centralized header for child screens (non-tab pages).
 * - Renders a back button that calls navigate(-1)
 * - Listens for the Android hardware back button via popstate
 */
export default function MobileHeader({ title }) {
  const navigate = useNavigate();

  // Android hardware back button support via browser history API
  useEffect(() => {
    // Push a sentinel state so popstate fires when back is pressed
    window.history.pushState({ mobileHeader: true }, "");

    const handlePopState = () => {
      navigate(-1);
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [navigate]);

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