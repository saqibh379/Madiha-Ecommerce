import { Link } from "react-router-dom";
import { MapPin, MessageCircle, Smartphone, Truck } from "lucide-react";
import brandLogo from "../../assets/brand/logo-horizontal.png";
import SocialIcon from "../common/SocialIcon";
import { useSettings } from "../../context/SettingsContext";
import { usePWAInstall } from "../../hooks/usePWAInstall";
import { appConfig } from "../../config/appConfig";
import { isValidHttpsSocialUrl } from "../../utils/settingsShared";
import { buildWhatsAppUrl } from "../../utils/whatsapp";

export default function Footer() {
  const { settings } = useSettings();
  const { isInstalled, handleInstallClick } = usePWAInstall();
  const brandName = settings.storeName || appConfig.appName;
  const hello = buildWhatsAppUrl(
    settings.whatsappNumber,
    appConfig.whatsappGreeting,
  );
  const activeSocialLinks = (Array.isArray(settings.socialLinks) ? settings.socialLinks : []).filter(
    (link) => link?.enabled && isValidHttpsSocialUrl(link.url),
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

          {(settings.deliveryTime || settings.storeAddress) ? (
            <div className="mt-5 space-y-2 text-sm text-ink/85">
              {settings.deliveryTime ? (
                <p className="flex items-start gap-2">
                  <Truck size={16} className="mt-0.5 shrink-0 text-clay" />
                  <span>{settings.deliveryTime}</span>
                </p>
              ) : null}
              {settings.storeAddress ? (
                <p className="flex items-start gap-2">
                  <MapPin size={16} className="mt-0.5 shrink-0 text-clay" />
                  <span>{settings.storeAddress}</span>
                </p>
              ) : null}
            </div>
          ) : null}

          {activeSocialLinks.length > 0 ? (
            <div className="mt-5 flex flex-wrap items-center gap-2.5" aria-label="Social links">
              {activeSocialLinks.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={link.label}
                  title={link.label}
                  className="grid h-10 w-10 place-items-center rounded-full border border-line bg-paper text-ink transition hover:border-ink hover:bg-ink hover:text-foam active:scale-95"
                >
                  <SocialIcon platform={link.platform} size={17} />
                </a>
              ))}
            </div>
          ) : null}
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
              <a
                href={hello}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-clay"
              >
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
      <div className="border-t border-line px-4 py-4 text-xs text-muted">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 sm:flex-row">
          <p>© {new Date().getFullYear()} {brandName}. Orders are confirmed on WhatsApp.</p>
          <Link to="/privacy-policy" className="hover:text-clay underline-offset-4 hover:underline">
            Privacy Policy
          </Link>
        </div>
      </div>
    </footer>
  );
}
