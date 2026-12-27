import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell,
  GalleryHorizontal,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Package,
  Settings,
  ShoppingCart,
  Tag,
} from "lucide-react";
import AdminSidebar from "./AdminSidebar";
import Badge from "../common/Badge";
import brandLogo from "../../assets/brand/logo-horizontal.png";
import { appConfig } from "../../config/appConfig";
import { useSettings } from "../../context/SettingsContext";
import { useToast } from "../../context/ToastContext";
import { isAdminSignedIn, logoutAdmin } from "../../services/authService";
import { getCarts } from "../../services/orderService";

const tabClass = ({ isActive }) =>
  `shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition ${
    isActive ? "bg-ink text-foam" : "bg-sand text-ink"
  }`;

const MOBILE_TABS = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/products", label: "Catalog", icon: Package },
  { to: "/admin/carts", label: "Carts", icon: ShoppingCart, badgeKey: "newCarts" },
  { to: "/admin/modals", label: "Modals", icon: Layers },
  { to: "/admin/discounts", label: "Discounts", icon: Tag },
  { to: "/admin/push", label: "Push", icon: Bell },
  { to: "/admin/promotions", label: "Promotions", icon: Megaphone },
  { to: "/admin/hero", label: "Hero", icon: GalleryHorizontal },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

export default function AdminLayout() {
  const { settings } = useSettings();
  const toast = useToast();
  const navigate = useNavigate();
  const [newCartsCount, setNewCartsCount] = useState(0);

  const loadNewCount = useCallback(async () => {
    if (!isAdminSignedIn()) return;
    try {
      const res = await getCarts({ status: "new" });
      setNewCartsCount(Number(res?.counts?.new) || 0);
    } catch {
      // Ignore badge fetch errors silently
    }
  }, []);

  useEffect(() => {
    loadNewCount();
    const onOrdersUpdated = () => loadNewCount();
    const onFocus = () => loadNewCount();
    window.addEventListener("mdh:orders-updated", onOrdersUpdated);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("mdh:orders-updated", onOrdersUpdated);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadNewCount]);

  useEffect(() => {
    const handleUnauthorized = () => {
      toast.error("Could not save to live database — please check connection or sign in again.");
      navigate("/admin/login", { replace: true });
    };
    window.addEventListener("mdh:admin-unauthorized", handleUnauthorized);
    return () => window.removeEventListener("mdh:admin-unauthorized", handleUnauthorized);
  }, [navigate, toast]);

  const logout = () => {
    logoutAdmin();
    navigate("/admin/login");
  };

  return (
    <div className="min-h-screen bg-paper md:flex md:h-dvh md:overflow-hidden">
      <AdminSidebar />
      <div className="min-w-0 md:h-dvh md:flex-1 md:overflow-y-auto">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-foam px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <img src={brandLogo} alt={settings.storeName} className="h-6 w-auto object-contain" />
            <span className="text-xs uppercase tracking-[0.14em] text-muted">Desk</span>
            {appConfig.useRemoteApi ? <Badge tone="moss">Live Cloud</Badge> : null}
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1 text-sm"
            aria-label="Sign out"
          >
            <LogOut size={16} />
            Sign out
          </button>
        </header>
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3 md:hidden">
          {MOBILE_TABS.map(({ to, label, icon: Icon, end, badgeKey }) => (
            <NavLink key={to} to={to} end={end} className={tabClass}>
              <span className="inline-flex items-center gap-1.5">
                <Icon size={14} /> {label}
                {badgeKey === "newCarts" && newCartsCount > 0 ? (
                  <span className="rounded-full bg-clay px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                    {newCartsCount}
                  </span>
                ) : null}
              </span>
            </NavLink>
          ))}
        </div>
        <main className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
