import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import StatsCards from "../components/StatsCards";
import { useProducts } from "../../../context/ProductContext";
import { useSettings } from "../../../context/SettingsContext";
import { getOrders } from "../../../services/orderService";
import { formatPrice } from "../../../utils/currency";

export default function AdminDashboard() {
  const { products, loading } = useProducts();
  const { settings } = useSettings();
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    getOrders().then(setOrders).catch(() => setOrders([]));
  }, []);

  const recent = [...products].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.16em] text-muted">Overview</p>
        <h1 className="font-display text-4xl">The desk</h1>
      </div>
      <StatsCards products={products} orders={orders.length} currency={settings.currency} />
      <section className="rounded-3xl border border-line bg-foam p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl">Recently touched</h2>
          <Link to="/admin/products" className="text-sm underline">Open catalog</Link>
        </div>
        {loading ? <p className="mt-4 text-sm text-muted">Loading the catalog...</p> : null}
        <ul className="mt-4 divide-y divide-line">
          {recent.map((product) => (
            <li key={product._id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span>
                <span className="font-medium">{product.name}</span>
                <span className="ml-2 text-muted">{product.category}</span>
              </span>
              <span>{product.stock} · {formatPrice(product.price, settings.currency)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
