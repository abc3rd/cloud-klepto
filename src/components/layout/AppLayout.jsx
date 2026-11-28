import { useRef, useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import BottomNav from "./BottomNav";
import useRealtimeSync from "@/hooks/useRealtimeSync";

// Tab paths that should preserve their scroll position
const TAB_PATHS = ["/", "/activity", "/profile"];

/**
 * Map any route to the tab that owns it, so we can preserve each tab's
 * sub-routing stack across tab switches.
 *   - "/" owns the dashboard plus its child screens (loan detail, peer profile, scan)
 *   - "/profile" owns the profile menu screens (track, about, contact)
 *   - "/create" is intentionally unowned — it's a one-off action, not a tab sub-route
 */
function getOweringTab(path) {
  if (path === "/activity") return "/activity";
  if (path === "/profile" || path === "/track" || path === "/about" || path === "/contact") return "/profile";
  if (path === "/" || path === "/request" || path.startsWith("/loan/") || path.startsWith("/peer/") || path === "/scan") return "/";
  return null;
}

export default function AppLayout() {
  useRealtimeSync();
  const location = useLocation();
  const navigate = useNavigate();
  const scrollRef = useRef({});
  const mainRef = useRef(null);
  const prevPathRef = useRef(location.pathname);
  const skipSaveRef = useRef(false);
  const [tabHistories, setTabHistories] = useState({});

  const isTab = (path) => TAB_PATHS.includes(path);

  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;

    const prevPath = prevPathRef.current;
    const currPath = location.pathname;
    const tabA = getOweringTab(prevPath);
    const tabB = getOweringTab(currPath);

    // Switching to a tab's root: restore that tab's preserved sub-route so the
    // user returns to where they were (genuine tab switch only — same-tab taps
    // fall through to the root, keeping it reachable).
    if (
      !skipSaveRef.current &&
      tabA !== tabB &&
      isTab(currPath) &&
      tabHistories[tabB] &&
      tabHistories[tabB] !== currPath &&
      !location.state?.resetTab
    ) {
      skipSaveRef.current = true;
      prevPathRef.current = currPath;
      navigate(tabHistories[tabB]);
      return;
    }

    if (skipSaveRef.current) {
      // Just performed a restore — don't clobber the preserved sub-route
      skipSaveRef.current = false;
    } else {
      if (isTab(prevPath)) {
        scrollRef.current[prevPath] = main.scrollTop;
      }
      if (tabB && tabHistories[tabB] !== currPath) {
        setTabHistories((h) => ({ ...h, [tabB]: currPath }));
      }
    }

    // Restore scroll position for incoming tab, or scroll to top for child screens
    if (isTab(currPath)) {
      const saved = scrollRef.current[currPath] ?? 0;
      requestAnimationFrame(() => {
        main.scrollTop = saved;
      });
    } else {
      requestAnimationFrame(() => {
        main.scrollTop = 0;
      });
    }

    prevPathRef.current = currPath;
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="h-[100dvh] bg-background max-w-lg mx-auto relative flex flex-col overflow-hidden">
      <main
        ref={mainRef}
        className={`flex-1 overflow-y-auto overscroll-contain ${["/create", "/trade"].includes(location.pathname) ? "" : "pb-24"}`}
      >
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}