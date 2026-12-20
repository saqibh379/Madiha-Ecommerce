import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Shield, ShoppingBag } from "lucide-react";
import SearchField from "../common/SearchField";
import { NotificationBellButton } from "./NotificationOptIn";
import brandLogo from "../../assets/brand/logo-horizontal.png";
import { useCart } from "../../context/CartContext";
import { useSettings } from "../../context/SettingsContext";

export default function StoreNavbar() {
  const { settings } = useSettings();
  const { count, openCart, pulse } = useCart();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const queryParam = params.get("q") || "";
  const [query, setQuery] = useState(queryParam);

  useEffect(() => {
    setQuery(queryParam);
  }, [queryParam]);

  const onSearch = (event) => {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/?q=${encodeURIComponent(value)}` : "/");
    window.setTimeout(() => {
      document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  };

  return (
    <header className="glass z-40">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link to="/" aria-label={settings.storeName} className="mr-auto inline-flex shrink-0 items-center md:mr-0">
          <img
            src={brandLogo}
            alt={settings.storeName}
            className="h-8 w-auto shrink-0 object-contain sm:h-9"
          />
        </Link>
        <form onSubmit={onSearch} className="ml-auto hidden min-w-0 flex-1 md:ml-6 md:block">
          <SearchField
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search the edit"
            ariaLabel="Search the catalog"
            name="nav-search"
          />
        </form>
        <NotificationBellButton />
        <Link
          to="/admin"
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-2 text-sm leading-5 text-muted hover:bg-sand hover:text-ink sm:px-3"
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
          <ShoppingBag key={`bag-${pulse}`} size={18} className={pulse > 0 ? "motion-pop" : ""} />
          {count > 0 ? (
            <span
              key={`count-${pulse}`}
              className={`absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-clay px-1 text-[11px] font-medium leading-none text-white ${
                pulse > 0 ? "motion-badge-pop" : ""
              }`}
            >
              {count}
            </span>
          ) : null}
        </button>
      </div>
    </header>
  );
}
