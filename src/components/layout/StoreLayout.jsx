import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { WifiOff } from "lucide-react";
import StoreNavbar from "./StoreNavbar";
import MobileBottomNav from "./MobileBottomNav";
import Footer from "./Footer";
import PWAInstallBanner from "./PWAInstallBanner";
import PWAUpdatePrompt from "./PWAUpdatePrompt";
import FloatingCartBar from "./FloatingCartBar";
import CartDrawer from "../../features/cart/CartDrawer";
import AnnouncementBar from "../../features/storefront/components/AnnouncementBar";
import StorePromoModal from "../../features/storefront/components/PromoOfferModal";
import { useSettings } from "../../context/SettingsContext";
import { useCart } from "../../context/CartContext";
import { usePresence } from "../../hooks/usePresence";

export default function StoreLayout() {
  const { settings } = useSettings();
  const { count, isOpen } = useCart();
  const showCartBar = count > 0 && !isOpen;
  const cartBar = usePresence(showCartBar, 280);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [updateBannerVisible, setUpdateBannerVisible] = useState(false);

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
    <div
      className={`min-h-screen transition-[padding-bottom] duration-300 ease-out ${
        count > 0
          ? "pb-[calc(10.25rem+env(safe-area-inset-bottom))] md:pb-28"
          : "pb-20 md:pb-0"
      }`}
    >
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
      <FloatingCartBar mounted={cartBar.mounted} visible={cartBar.visible} />
      <PWAUpdatePrompt
        hasCartBar={cartBar.mounted && !isOpen}
        onVisibilityChange={setUpdateBannerVisible}
      />
      <PWAInstallBanner hidden={cartBar.mounted || isOpen || updateBannerVisible} />
      <StorePromoModal />
    </div>
  );
}
