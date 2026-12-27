import { Navigate, Route, Routes } from "react-router-dom";
import StoreLayout from "./components/layout/StoreLayout";
import AdminLayout from "./components/layout/AdminLayout";
import HomePage from "./features/storefront/pages/HomePage";
import ProductDetailsPage from "./features/storefront/pages/ProductDetailsPage";
import PrivacyPolicyPage from "./features/storefront/pages/PrivacyPolicyPage";
import AdminLogin from "./features/admin/pages/AdminLogin";
import AdminDashboard from "./features/admin/pages/AdminDashboard";
import AdminProducts from "./features/admin/pages/AdminProducts";
import AdminSettings from "./features/admin/pages/AdminSettings";
import AdminPromotions from "./features/admin/pages/AdminPromotions";
import AdminHero from "./features/admin/pages/AdminHero";
import AdminModals from "./features/admin/pages/AdminModals";
import AdminDiscounts from "./features/admin/pages/AdminDiscounts";
import AdminPushAlerts from "./features/admin/pages/AdminPushAlerts";
import AdminCarts from "./features/admin/pages/AdminCarts";
import PWAUpdatePrompt from "./components/layout/PWAUpdatePrompt";
import { useCart } from "./context/CartContext";
import { isAdminSignedIn } from "./services/authService";

function AdminGuard({ children }) {
  if (!isAdminSignedIn()) return <Navigate to="/admin/login" replace />;
  return children;
}

function MissingPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-24 text-center">
      <h1 className="font-display text-5xl">This page is not in the shop</h1>
      <a href="/" className="mt-4 inline-block text-sm underline">Return home</a>
    </main>
  );
}

export default function App() {
  const { count, isOpen } = useCart();

  return (
    <>
      <Routes>
        <Route element={<StoreLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/product/:id" element={<ProductDetailsPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="*" element={<MissingPage />} />
        </Route>
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route
          path="/admin"
          element={
            <AdminGuard>
              <AdminLayout />
            </AdminGuard>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="catalog" element={<AdminProducts />} />
          <Route path="carts" element={<AdminCarts />} />
          <Route path="modals" element={<AdminModals />} />
          <Route path="discounts" element={<AdminDiscounts />} />
          <Route path="push" element={<AdminPushAlerts />} />
          <Route path="promotions" element={<AdminPromotions />} />
          <Route path="hero" element={<AdminHero />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
      </Routes>
      <PWAUpdatePrompt hasCartBar={count > 0 && !isOpen} />
    </>
  );
}
