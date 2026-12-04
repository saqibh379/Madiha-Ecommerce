import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, Megaphone, Package, Settings } from "lucide-react";
import { appConfig } from "../../config/appConfig";
import { useSettings } from "../../context/SettingsContext";

const linkClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm ${
    isActive ? "bg-ink text-foam" : "text-ink hover:bg-sand"
  }`;

export default function AdminSidebar() {
  const { settings } = useSettings();
  const navigate = useNavigate();

  const logout = () => {
    sessionStorage.removeItem(appConfig.storageKeys.adminSession);
    navigate("/admin/login");
  };

  return (
    <aside className="hidden border-r border-line bg-foam md:flex md:min-h-screen md:flex-col md:px-4 md:py-6">
      <div className="px-3">
        <p className="text-xs uppercase tracking-[0.16em] text-muted">Store desk</p>
        <p className="font-display text-3xl">{settings.storeName}</p>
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
