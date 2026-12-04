import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, ShoppingBag, Shield } from "lucide-react";
import { useCart } from "../../context/CartContext";
import { useSettings } from "../../context/SettingsContext";

export default function StoreNavbar() {
  const { settings } = useSettings();
  const { count, openCart } = useCart();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const onSearch = (event) => {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/?q=${encodeURIComponent(value)}` : "/");
  };

  return (
    <header className="glass z-40">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link to="/" className="font-display text-[1.7rem] leading-none tracking-tight">
          {settings.storeName}
        </Link>
        <form onSubmit={onSearch} className="relative ml-auto hidden min-w-0 flex-1 md:ml-6 md:block">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search the edit"
            aria-label="Search the catalog"
            className="field h-10 pl-9"
          />
        </form>
        <Link
          to="/admin"
          className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-muted hover:bg-sand hover:text-ink md:ml-0"
        >
          <Shield size={16} />
          <span className="hidden sm:inline">Desk</span>
        </Link>
        <button
          type="button"
          onClick={openCart}
          className="relative grid h-10 w-10 place-items-center rounded-full bg-ink text-foam"
          aria-label={`Open bag, ${count} items`}
        >
          <ShoppingBag size={18} />
          {count > 0 ? (
            <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-clay px-1 text-[11px] text-white">
              {count}
            </span>
          ) : null}
        </button>
      </div>
    </header>
  );
}
