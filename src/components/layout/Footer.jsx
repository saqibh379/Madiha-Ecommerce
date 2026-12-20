import { Link } from "react-router-dom";
import { MessageCircle, Smartphone } from "lucide-react";
import brandLogo from "../../assets/brand/logo-horizontal.png";
import { useSettings } from "../../context/SettingsContext";
import { usePWAInstall } from "../../hooks/usePWAInstall";
import { appConfig } from "../../config/appConfig";
import { buildWhatsAppUrl } from "../../utils/whatsapp";

export default function Footer() {
  const { settings } = useSettings();
  const { isInstalled, handleInstallClick } = usePWAInstall();
  const brandName = settings.storeName || appConfig.appName;
  const hello = buildWhatsAppUrl(
    settings.whatsappNumber,
    appConfig.whatsappGreeting,
  );

  return (
    <footer className="mt-16 border-t border-line bg-foam">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <Link to="/" aria-label={brandName} className="inline-flex items-center">
            <img
              src={brandLogo}
              alt={brandName}
              className="h-8 w-auto object-contain sm:h-9"
            />
          </Link>
          <p className="mt-3 max-w-sm text-sm leading-6 text-muted">{settings.tagline}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Rooms</p>
          <ul className="mt-3 space-y-2 text-sm">
            {appConfig.categories.map((category) => (
              <li key={category}>
                <Link to={`/?category=${encodeURIComponent(category)}`} className="hover:text-clay">
                  {category}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Desk</p>
          <ul className="mt-3 space-y-3 text-sm">
            <li>
              <a href={hello} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-clay">
                <MessageCircle size={15} />
                WhatsApp the shop
              </a>
            </li>
            <li>
              <Link to="/admin" className="hover:text-clay">
                Open the store desk
              </Link>
            </li>
            {!isInstalled ? (
              <li>
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="group inline-flex items-start gap-2 text-left transition hover:text-clay"
                >
                  <Smartphone size={16} className="mt-0.5 shrink-0" />
                  <span>
                    <span className="block font-medium">Install {brandName} App</span>
                    <span className="block text-xs text-muted">Fast access right from your home screen</span>
                  </span>
                </button>
              </li>
            ) : null}
          </ul>
        </div>
      </div>
      <div className="border-t border-line px-4 py-4 text-center text-xs text-muted">
        © {new Date().getFullYear()} {brandName}. Orders are confirmed on WhatsApp.
      </div>
    </footer>
  );
}
