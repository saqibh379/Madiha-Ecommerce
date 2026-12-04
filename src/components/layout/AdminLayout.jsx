import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, Megaphone, Package, Settings } from "lucide-react";
import AdminSidebar from "./AdminSidebar";
import { appConfig } from "../../config/appConfig";

const tabClass = ({ isActive }) =>
  `whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${isActive ? "bg-ink text-foam" : "bg-sand text-ink"}`;

export default function AdminLayout() {
  const navigate = useNavigate();
  const logout = () => {
    sessionStorage.removeItem(appConfig.storageKeys.adminSession);
    navigate("/admin/login");
  };

  return (
    <div className="min-h-screen bg-paper md:grid md:grid-cols-[240px_1fr]">
      <AdminSidebar />
      <div>
        <header className="glass sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 md:hidden">
          <p className="font-display text-2xl">Desk</p>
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
