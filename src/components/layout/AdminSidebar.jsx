import { useCallback, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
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
import { isAdminSignedIn, logoutAdmin } from "../../services/authService";
import { getCarts } from "../../services/orderService";
import brandLogo from "../../assets/brand/logo-horizontal.png";
import Badge from "../common/Badge";
import { appConfig } from "../../config/appConfig";
import { useSettings } from "../../context/SettingsContext";

const linkClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition ${
    isActive ? "bg-ink text-foam" : "text-ink hover:bg-sand"
  }`;

const NAV_ITEMS = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/products", label: "Catalog", icon: Package },
  { to: "/admin/carts", label: "Carts", icon: ShoppingCart, badgeKey: "newCarts" },
  { to: "/admin/modals", label: "Modals", icon: Layers },
  { to: "/admin/discounts", label: "Discounts", icon: Tag },
  { to: "/admin/push", label: "Push Alerts", icon: Bell },
  { to: "/admin/promotions", label: "Promotions", icon: Megaphone },
  { to: "/admin/hero", label: "Hero", icon: GalleryHorizontal },
  { to: "/admin/settings", label: "Shop settings", icon: Settings },
];

export default function AdminSidebar() {
  const { settings } = useSettings();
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

  const logout = () => {
    logoutAdmin();
    navigate("/admin/login");
  };

  return (
    <aside className="hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto border-r border-line bg-foam px-4 py-6 md:flex">
      <div className="px-3">
        <p className="text-xs uppercase tracking-[0.16em] text-muted">Store desk</p>
        <img
          src={brandLogo}
          alt={settings.storeName}
          className="mt-2 h-7 w-auto object-contain"
        />
        {appConfig.useRemoteApi ? (
          <Badge tone="moss" className="mt-2.5">
            Live Cloud
          </Badge>
        ) : null}
      </div>
      <nav className="mt-8 space-y-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end, badgeKey }) => (
          <NavLink key={to} to={to} end={end} className={linkClass}>
            <Icon size={18} />
            <span className="flex-1">{label}</span>
            {badgeKey === "newCarts" && newCartsCount > 0 ? (
              <span className="rounded-full bg-clay px-2 py-0.5 text-[11px] font-medium leading-none text-white">
                {newCartsCount}
              </span>
            ) : null}
          </NavLink>
        ))}
      </nav>
      <button
        type="button"
        onClick={logout}
        className="mt-auto flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm hover:bg-sand"
      >
        <LogOut size={18} />
        Sign out
      </button>
    </aside>
  );
}
