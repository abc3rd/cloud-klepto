import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

// Bottom-navigation root tab paths where a back button is not meaningful.
const ROOT_TAB_PATHS = ["/", "/request", "/create", "/activity", "/profile"];

/**
 * Centralized header for child screens (non-tab pages).
 * Renders a back button that calls navigate(-1). React Router owns the
 * history stack, so the Android hardware back button is handled natively
 * without any manual pushState/popstate wiring.
 *
 * The back button is hidden on root bottom-tab destinations (where there is
 * nothing to go "back" to) and can also be suppressed per-page via
 * showBackButton={false}.
 */
export default function MobileHeader({ title, showBackButton = true }) {
  const navigate = useNavigate();
  const location = useLocation();
  const isRootTab = ROOT_TAB_PATHS.includes(location.pathname);
  const showBack = showBackButton && !isRootTab;

  return (
    <div className="flex items-center gap-3 safe-area-top pb-4 px-5 select-none">
      {showBack && (
        <Button
          variant="ghost"
          size="icon"
          className="rounded-full min-w-[44px] min-h-[44px]"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
      )}
      <h1 className="text-lg font-bold">{title}</h1>
    </div>
  );
}