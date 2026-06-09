import { useRef, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import BottomNav from "./BottomNav";

// Tab paths that should preserve their scroll position
const TAB_PATHS = ["/", "/request", "/activity", "/profile"];

export default function AppLayout() {
  const location = useLocation();
  const scrollRef = useRef({});
  const mainRef = useRef(null);
  const prevPathRef = useRef(location.pathname);

  const isTab = (path) => TAB_PATHS.includes(path);

  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;

    const prevPath = prevPathRef.current;
    const currPath = location.pathname;

    // Save scroll position of the outgoing tab before switching
    if (isTab(prevPath)) {
      scrollRef.current[prevPath] = main.scrollTop;
    }

    // Restore scroll position for incoming tab, or scroll to top for child screens
    if (isTab(currPath)) {
      const saved = scrollRef.current[currPath] ?? 0;
      // Use rAF to ensure the new content has rendered
      requestAnimationFrame(() => {
        main.scrollTop = saved;
      });
    } else {
      requestAnimationFrame(() => {
        main.scrollTop = 0;
      });
    }

    prevPathRef.current = currPath;
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-background max-w-lg mx-auto relative flex flex-col">
      <main
        ref={mainRef}
        className="flex-1 overflow-y-auto pb-24"
        style={{ height: "100dvh" }}
      >
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}