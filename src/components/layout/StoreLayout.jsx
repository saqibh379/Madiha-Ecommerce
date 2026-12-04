import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { WifiOff } from "lucide-react";
import StoreNavbar from "./StoreNavbar";
import MobileBottomNav from "./MobileBottomNav";
import Footer from "./Footer";
import PWAInstallBanner from "./PWAInstallBanner";
import CartDrawer from "../../features/cart/CartDrawer";
import AnnouncementBar from "../../features/storefront/components/AnnouncementBar";
import StorePromoModal from "../../features/storefront/components/PromoOfferModal";
import { useSettings } from "../../context/SettingsContext";

export default function StoreLayout() {
  const { settings } = useSettings();
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <div className="sticky top-0 z-40">
        <AnnouncementBar />
        <StoreNavbar />
      </div>
      {settings.announcement ? (
        <div className="bg-moss px-4 py-2 text-center text-xs tracking-wide text-foam">
          {settings.announcement}
        </div>
      ) : null}
      {!online ? (
        <div className="flex items-center justify-center gap-2 bg-ink px-4 py-2 text-center text-xs text-foam">
          <WifiOff size={14} />
          You are offline. Saved catalog and bag are still here.
        </div>
      ) : null}
      <Outlet />
      <Footer />
      <MobileBottomNav />
      <CartDrawer />
      <PWAInstallBanner />
      <StorePromoModal />
    </div>
  );
}
