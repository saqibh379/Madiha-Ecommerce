import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { GalleryHorizontal, LayoutDashboard, LogOut, Megaphone, Package, Settings } from "lucide-react";
import AdminSidebar from "./AdminSidebar";
import brandLogo from "../../assets/brand/logo-horizontal.png";
import { useSettings } from "../../context/SettingsContext";
import { logoutAdmin } from "../../services/authService";

const tabClass = ({ isActive }) =>
  `whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${isActive ? "bg-ink text-foam" : "bg-sand text-ink"}`;

export default function AdminLayout() {
  const { settings } = useSettings();
  const navigate = useNavigate();
  const logout = () => {
    logoutAdmin();
    navigate("/admin/login");
  };

  return (
    <div className="min-h-screen bg-paper md:flex md:h-dvh md:overflow-hidden">
      <AdminSidebar />
      <div className="min-w-0 md:h-dvh md:flex-1 md:overflow-y-auto">
        <header className="glass sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <img src={brandLogo} alt={settings.storeName} className="h-6 w-auto object-contain" />
            <span className="text-xs uppercase tracking-[0.14em] text-muted">Desk</span>
          </div>
          <button type="button" onClick={logout} className="inline-flex items-center gap-1 text-sm" aria-label="Sign out">
            <LogOut size={16} />
            Sign out
          </button>
        </header>
        <div className="flex gap-2 overflow-x-auto px-4 py-3 md:hidden">
          <NavLink to="/admin" end className={tabClass}>
            <span className="inline-flex items-center gap-1"><LayoutDashboard size={14} /> Overview</span>
          </NavLink>
          <NavLink to="/admin/products" className={tabClass}>
            <span className="inline-flex items-center gap-1"><Package size={14} /> Catalog</span>
          </NavLink>
          <NavLink to="/admin/promotions" className={tabClass}>
            <span className="inline-flex items-center gap-1"><Megaphone size={14} /> Promotions</span>
          </NavLink>
          <NavLink to="/admin/hero" className={tabClass}>
            <span className="inline-flex items-center gap-1"><GalleryHorizontal size={14} /> Hero</span>
          </NavLink>
          <NavLink to="/admin/settings" className={tabClass}>
            <span className="inline-flex items-center gap-1"><Settings size={14} /> Settings</span>
          </NavLink>
        </div>
        <main className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
