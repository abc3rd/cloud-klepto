import { Link, useLocation, useNavigate } from "react-router-dom";
import { Home, Clock, User } from "lucide-react";

const navItems = [
  { path: "/", icon: Home, label: "Home" },
  { path: "/activity", icon: Clock, label: "Activity" },
  { path: "/profile", icon: User, label: "Me" },
];

// Screens that are full-screen actions hide the menu (like a payment screen would).
const HIDDEN_ON = ["/create", "/trade"];

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  if (HIDDEN_ON.includes(location.pathname)) return null;

  const handleNavClick = (e, path) => {
    if (location.pathname === path) {
      e.preventDefault();
      navigate(path, { replace: false, state: { resetTab: true } });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-xl border-t border-border safe-area-bottom">
      <div className="grid grid-cols-3 max-w-lg mx-auto h-16">
        {navItems.map(({ path, icon: Icon, label }) => {
          const isActive = location.pathname === path;
          return (
            <Link
              key={path}
              to={path}
              onClick={(e) => handleNavClick(e, path)}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 min-h-[44px] text-xs transition-colors ${
                isActive ? "text-primary font-bold" : "text-muted-foreground font-semibold"
              }`}
            >
              <Icon className="w-6 h-6" strokeWidth={isActive ? 2.4 : 2} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
