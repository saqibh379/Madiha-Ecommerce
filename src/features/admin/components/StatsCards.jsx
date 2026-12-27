import { Link } from "react-router-dom";
import { Boxes, CircleAlert, CircleDollarSign, Package, Star } from "lucide-react";
import { formatPrice } from "../../../utils/currency";
import { appConfig } from "../../../config/appConfig";

function Card({ icon: Icon, label, value, note, to }) {
  const content = (
    <>
      <div className="flex items-center justify-between text-muted">
        <p className="text-xs uppercase tracking-[0.14em]">{label}</p>
        <Icon size={18} />
      </div>
      <p className="mt-3 font-display text-4xl">{value}</p>
      {note ? <p className="mt-1 text-sm text-muted">{note}</p> : null}
    </>
  );
  if (to) {
    return (
      <Link
        to={to}
        className="block rounded-3xl border border-line bg-foam p-5 transition hover:border-muted hover:bg-sand/40"
      >
        {content}
      </Link>
    );
  }
  return <article className="rounded-3xl border border-line bg-foam p-5">{content}</article>;
}

export default function StatsCards({ products, orders, newOrders = 0, currency }) {
  const total = products.length;
  const active = products.filter((item) => item.active !== false);
  const hidden = total - active.length;
  const units = active.reduce((sum, item) => sum + item.stock, 0);
  const low = active.filter((item) => item.stock > 0 && item.stock <= appConfig.lowStockThreshold).length;
  const soldOut = active.filter((item) => item.stock <= 0).length;
  const featured = active.filter((item) => item.isFeatured ?? item.featured).length;
  const value = active.reduce((sum, item) => sum + item.price * item.stock, 0);
  const piecesNote =
    hidden > 0
      ? `${active.length} active · ${hidden} hidden · ${soldOut} sold out`
      : `${active.length} active · ${soldOut} sold out`;
  const ordersNote =
    newOrders > 0
      ? `${orders} carts (${newOrders} new) — View Carts`
      : `${orders} WhatsApp carts logged`;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <Card icon={Package} label="Pieces" value={total} note={piecesNote} />
      <Card icon={Star} label="Featured" value={featured} note="Shown in the spotlight" />
      <Card icon={Boxes} label="Units on hand" value={units} />
      <Card icon={CircleAlert} label="Low stock" value={low} note={`${appConfig.lowStockThreshold} or fewer left`} />
      <Card icon={CircleDollarSign} label="Catalog value" value={formatPrice(value, currency)} note={ordersNote} to="/admin/carts" />
    </div>
  );
}
