import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Layers, Plus, ShoppingCart, Tag } from "lucide-react";
import StatsCards from "../components/StatsCards";
import Badge from "../../../components/common/Badge";
import { useProducts } from "../../../context/ProductContext";
import { useSettings } from "../../../context/SettingsContext";
import { useModals } from "../../../context/ModalContext";
import { getCarts } from "../../../services/orderService";
import { formatPrice } from "../../../utils/currency";

export default function AdminDashboard() {
  const { products, loading } = useProducts();
  const { settings } = useSettings();
  const { activeModal } = useModals();
  const [orderSummary, setOrderSummary] = useState({ total: 0, newCount: 0 });

  useEffect(() => {
    getCarts()
      .then((res) =>
        setOrderSummary({
          total: Number(res?.total ?? res?.orders?.length) || 0,
          newCount: Number(res?.counts?.new) || 0,
        }),
      )
      .catch(() => setOrderSummary({ total: 0, newCount: 0 }));
  }, []);

  const recent = [...products]
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Overview</p>
          <h1 className="font-display text-4xl">The desk</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/products?action=new"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-foam transition hover:bg-moss-deep"
          >
            <Plus size={15} />
            Add Product
          </Link>
          <Link
            to="/admin/carts"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-foam px-4 text-sm font-medium text-ink transition hover:bg-sand"
          >
            <ShoppingCart size={15} />
            View Carts
            {orderSummary.newCount > 0 ? (
              <span className="rounded-full bg-clay px-1.5 py-0.5 text-[11px] font-medium leading-none text-white">
                {orderSummary.newCount}
              </span>
            ) : null}
          </Link>
          <Link
            to="/admin/push"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-foam px-4 text-sm font-medium text-ink transition hover:bg-sand"
          >
            <Bell size={15} />
            Send Push Alert
          </Link>
          <Link
            to="/admin/modals"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-foam px-4 text-sm font-medium text-ink transition hover:bg-sand"
          >
            <Layers size={15} />
            Manage Modals
          </Link>
          <Link
            to="/admin/discounts?action=new"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-foam px-4 text-sm font-medium text-ink transition hover:bg-sand"
          >
            <Tag size={15} />
            Create Discount
          </Link>
        </div>
      </div>

      <StatsCards
        products={products}
        orders={orderSummary.total}
        newOrders={orderSummary.newCount}
        currency={settings.currency}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-foam px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <Layers size={18} className="shrink-0 text-muted" />
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.14em] text-muted">Live storefront modal</p>
            <p className="truncate text-sm font-medium">
              {activeModal ? activeModal.internalName : "None active"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {activeModal ? <Badge tone="moss">Active</Badge> : <Badge tone="line">Off</Badge>}
          <Link to="/admin/modals" className="text-sm underline underline-offset-4">
            Manage
          </Link>
        </div>
      </div>

      <section className="rounded-3xl border border-line bg-foam p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl">Recently touched</h2>
          <Link to="/admin/products" className="text-sm underline underline-offset-4">
            Open catalog
          </Link>
        </div>
        {loading ? <p className="mt-4 text-sm text-muted">Loading the catalog...</p> : null}
        <ul className="mt-4 divide-y divide-line">
          {recent.map((product) => (
            <li key={product._id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="min-w-0 truncate">
                <span className="font-medium">{product.name}</span>
                <span className="ml-2 text-muted">{product.category}</span>
              </span>
              <span className="shrink-0">
                {product.stock} · {formatPrice(product.price, settings.currency)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
