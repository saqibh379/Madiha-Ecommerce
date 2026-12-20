import { NavLink, useNavigate } from "react-router-dom";
import { GalleryHorizontal, LayoutDashboard, LogOut, Megaphone, Package, Settings } from "lucide-react";
import { logoutAdmin } from "../../services/authService";
import brandLogo from "../../assets/brand/logo-horizontal.png";
import { useSettings } from "../../context/SettingsContext";

const linkClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm ${
    isActive ? "bg-ink text-foam" : "text-ink hover:bg-sand"
  }`;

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
      </div>
      <nav className="mt-8 space-y-1">
        <NavLink to="/admin" end className={linkClass}>
          <LayoutDashboard size={18} />
          Overview
        </NavLink>
        <NavLink to="/admin/products" className={linkClass}>
          <Package size={18} />
          Catalog
        </NavLink>
        <NavLink to="/admin/promotions" className={linkClass}>
          <Megaphone size={18} />
          Promotions
        </NavLink>
        <NavLink to="/admin/hero" className={linkClass}>
          <GalleryHorizontal size={18} />
          Hero
        </NavLink>
        <NavLink to="/admin/settings" className={linkClass}>
          <Settings size={18} />
          Shop settings
        </NavLink>
      </nav>
      <button type="button" onClick={logout} className="mt-auto flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm hover:bg-sand">
        <LogOut size={18} />
        Sign out
      </button>
    </aside>
  );
}
