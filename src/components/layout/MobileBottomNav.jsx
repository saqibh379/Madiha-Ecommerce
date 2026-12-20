import { NavLink } from "react-router-dom";
import { House, LayoutGrid, Shield, ShoppingBag } from "lucide-react";
import { useCart } from "../../context/CartContext";

const itemClass = ({ isActive }) =>
  `flex flex-1 flex-col items-center gap-1 py-2 text-[11px] ${isActive ? "text-ink" : "text-muted"}`;

export default function MobileBottomNav() {
  const { count, openCart, pulse } = useCart();

  return (
    <nav className="glass fixed inset-x-0 bottom-0 z-40 border-t md:hidden">
      <div className="mx-auto flex max-w-lg items-stretch px-2 pb-[env(safe-area-inset-bottom)]">
        <NavLink to="/" end className={itemClass}>
          <House size={18} />
          Home
        </NavLink>
        <a href="/#catalog" className="flex flex-1 flex-col items-center gap-1 py-2 text-[11px] text-muted">
          <LayoutGrid size={18} />
          Edit
        </a>
        <button type="button" onClick={openCart} className="relative flex flex-1 flex-col items-center gap-1 py-2 text-[11px] text-muted">
          <ShoppingBag size={18} />
          Bag
          {count > 0 ? (
            <span
              key={pulse}
              className={`absolute right-5 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-clay px-1 text-[10px] leading-none text-white ${
                pulse > 0 ? "motion-badge-pop" : ""
              }`}
            >
              {count}
            </span>
          ) : null}
        </button>
        <NavLink to="/admin" className={itemClass}>
          <Shield size={18} />
          Desk
        </NavLink>
      </div>
    </nav>
  );
}
