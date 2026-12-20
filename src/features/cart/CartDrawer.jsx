import Drawer from "../../components/common/Drawer";
import { appConfig } from "../../config/appConfig";
import { useCart } from "../../context/CartContext";
import { useProducts } from "../../context/ProductContext";
import { useSettings } from "../../context/SettingsContext";
import { formatPrice } from "../../utils/currency";
import { buildOrderMessage, buildWhatsAppUrl } from "../../utils/whatsapp";
import { createOrder } from "../../services/orderService";
import CartItem from "./CartItem";
import WhatsAppCheckoutForm from "./WhatsAppCheckoutForm";

export default function CartDrawer() {
  const { items, isOpen, closeCart, updateQty, removeItem, clear, subtotal, deliveryFee, total } = useCart();
  const { refresh: refreshProducts } = useProducts();
  const { settings } = useSettings();

  const placeOrder = async (customer) => {
    if (!navigator.onLine) {
      throw new Error("Reconnect to send this order on WhatsApp. The bag is saved on this device.");
    }
    const order = await createOrder({
      customerName: customer.name,
      phone: customer.phone,
      city: customer.city,
      address: customer.address,
      notes: customer.notes,
      items,
      subtotal,
      deliveryFee,
      total,
      currency: settings.currency,
    });
    const message = buildOrderMessage({
      storeName: settings.storeName,
      customer,
      items,
      subtotal,
      deliveryFee,
      total,
      currency: settings.currency,
    });
    const url = buildWhatsAppUrl(settings.whatsappNumber, message);
    window.open(url, "_blank", "noopener,noreferrer");
    clear();
    closeCart();
    if (appConfig.useRemoteApi) {
      refreshProducts();
    }
    return order;
  };

  return (
    <Drawer open={isOpen} onClose={closeCart} title="Your bag">
      <div className="min-h-0 flex-1 overflow-y-auto px-5">
        {items.length === 0 ? (
          <p className="py-10 text-sm text-muted">The bag is empty. Add a piece from the edit.</p>
        ) : (
          items.map((item) => (
            <CartItem key={item.productId} item={item} onQty={updateQty} onRemove={removeItem} />
          ))
        )}
      </div>
      <div className="max-h-[58%] overflow-y-auto border-t border-line px-5 py-4">
        <div className="mb-3 space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Subtotal</span>
            <span>{formatPrice(subtotal, settings.currency)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Delivery</span>
            <span>{items.length === 0 ? "—" : deliveryFee === 0 ? "Free" : formatPrice(deliveryFee, settings.currency)}</span>
          </div>
          <div className="flex justify-between text-base font-medium">
            <span>Total</span>
            <span>{formatPrice(total, settings.currency)}</span>
          </div>
        </div>
        <WhatsAppCheckoutForm disabled={items.length === 0} onSubmit={placeOrder} />
      </div>
    </Drawer>
  );
}
