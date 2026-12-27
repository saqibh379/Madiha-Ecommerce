import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Shield, ShoppingBag, Smartphone } from "lucide-react";
import SearchField from "../common/SearchField";
import { NotificationBellButton } from "./NotificationOptIn";
import brandLogo from "../../assets/brand/logo-horizontal.png";
import { appConfig } from "../../config/appConfig";
import { useCart } from "../../context/CartContext";
import { useSettings } from "../../context/SettingsContext";
import { usePWAInstall } from "../../hooks/usePWAInstall";

export default function StoreNavbar() {
  const { settings } = useSettings();
  const { count, openCart, pulse } = useCart();
  const { isInstalled, handleInstallClick } = usePWAInstall();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const queryParam = params.get("q") || "";
  const [query, setQuery] = useState(queryParam);
  const brandName = settings.storeName || appConfig.appName;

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
    <header className="border-b border-line bg-foam shadow-[0_1px_2px_rgba(28,25,21,0.04)]">
      <div className="relative mx-auto flex h-16 max-w-6xl items-center gap-1.5 px-3.5 sm:gap-2.5 sm:px-4">
        <Link to="/" aria-label={brandName} className="mr-auto inline-flex shrink-0 items-center md:mr-0">
          <img
            src={brandLogo}
            alt={brandName}
            className="h-7 w-auto shrink-0 object-contain min-[420px]:h-8 sm:h-9"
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
        {!isInstalled ? (
          <button
            type="button"
            onClick={handleInstallClick}
            aria-label={`Install ${brandName} App`}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-foam px-2.5 text-xs font-medium text-ink transition hover:bg-sand active:scale-95 sm:h-10 sm:px-3.5 sm:text-sm"
          >
            <Smartphone size={15} className="shrink-0" />
            <span>
              Install<span className="hidden min-[420px]:inline"> App</span>
            </span>
          </button>
        ) : null}
        <NotificationBellButton />
        <Link
          to="/admin"
          aria-label="Store desk"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2 text-sm leading-5 text-muted hover:bg-sand hover:text-ink sm:h-10 sm:px-3"
        >
          <Shield size={16} />
          <span className="hidden sm:inline">Desk</span>
        </Link>
        <button
          type="button"
          onClick={openCart}
          className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-foam sm:h-10 sm:w-10"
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
