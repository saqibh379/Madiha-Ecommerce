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
  Tag,
} from "lucide-react";
import { logoutAdmin } from "../../services/authService";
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
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={linkClass}>
            <Icon size={18} />
            {label}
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
