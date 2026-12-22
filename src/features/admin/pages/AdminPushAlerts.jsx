import { useLocation } from "react-router-dom";
import PushBroadcastCard from "../components/PushBroadcastCard";
import { useProducts } from "../../../context/ProductContext";

export default function AdminPushAlerts() {
  const { products } = useProducts();
  const location = useLocation();
  const draftOffer = location.state?.draftOffer || null;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.16em] text-muted">Push Alerts</p>
        <h1 className="font-display text-4xl">Broadcast alerts</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Compose announcements, offers, or new arrivals with a live mobile preview before sending to subscribers.
        </p>
      </div>
      <PushBroadcastCard products={products} draftOffer={draftOffer} />
    </div>
  );
}
