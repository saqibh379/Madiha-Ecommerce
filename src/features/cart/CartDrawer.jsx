import { useState } from "react";
import { Tag, Truck, X } from "lucide-react";
import Drawer from "../../components/common/Drawer";
import Button from "../../components/common/Button";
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
  const {
    items,
    isOpen,
    closeCart,
    updateQty,
    removeItem,
    clear,
    subtotal,
    appliedDiscount,
    discountAmount,
    discountLabel,
    discountNotice,
    applyDiscountCode,
    removeDiscountCode,
    deliveryFee,
    total,
  } = useCart();
  const { refresh: refreshProducts } = useProducts();
  const { settings } = useSettings();

  const [codeInput, setCodeInput] = useState("");
  const [codeError, setCodeError] = useState("");
  const [applying, setApplying] = useState(false);

  const handleApplyCode = async (event) => {
    event.preventDefault();
    setCodeError("");
    if (!codeInput.trim()) {
      setCodeError("Enter a discount code.");
      return;
    }
    setApplying(true);
    try {
      const result = await applyDiscountCode(codeInput);
      if (!result.ok) {
        setCodeError(result.message || "Invalid discount code.");
      } else {
        setCodeInput("");
      }
    } finally {
      setApplying(false);
    }
  };

  const placeOrder = async (customer) => {
    if (!navigator.onLine) {
      throw new Error("Reconnect to send this order on WhatsApp. The bag is saved on this device.");
    }

    // Save to MongoDB Atlas first (keepalive + short timeout so WhatsApp always opens smoothly)
    const saveResult = await createOrder(
      {
        customer,
        customerName: customer.name,
        phone: customer.phone,
        city: customer.city,
        address: customer.address,
        notes: customer.notes,
        items,
        subtotal,
        discountCode: appliedDiscount?.code || "",
        discountLabel: discountLabel || "",
        discountAmount,
        deliveryFee,
        total,
        currency: settings.currency,
      },
      { keepalive: true, timeoutMs: 2500 },
    );

    const savedOrder = saveResult?.order || null;
    const message = buildOrderMessage({
      storeName: settings.storeName,
      orderNumber: savedOrder?.orderNumber || "",
      customer,
      items,
      subtotal,
      discountCode: appliedDiscount?.code || "",
      discountLabel: discountLabel || "",
      discountAmount,
      deliveryFee,
      total,
      currency: settings.currency,
    });
    const url = buildWhatsAppUrl(settings.whatsappNumber, message);
    const opened = window.open(url, "_blank", "noopener,noreferrer");
    if (!opened) {
      window.location.assign(url);
    }

    clear();
    setCodeInput("");
    setCodeError("");
    closeCart();
    if (appConfig.useRemoteApi) {
      refreshProducts();
    }
    return savedOrder;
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
      <div className="max-h-[62%] overflow-y-auto border-t border-line px-5 py-4">
        {items.length > 0 ? (
          <div className="mb-4 space-y-2">
            {appliedDiscount ? (
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-moss/30 bg-moss/10 px-3.5 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-moss-deep">
                  <Tag size={13} />
                  <span className="font-mono font-semibold">{appliedDiscount.code}</span>
                  <span>applied</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    removeDiscountCode();
                    setCodeError("");
                  }}
                  className="inline-flex items-center gap-1 font-medium text-muted hover:text-ink"
                  aria-label={`Remove discount code ${appliedDiscount.code}`}
                >
                  <X size={13} />
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCode} className="flex items-center gap-2">
                <input
                  type="text"
                  value={codeInput}
                  onChange={(event) => {
                    setCodeError("");
                    setCodeInput(event.target.value.toUpperCase());
                  }}
                  placeholder="Discount code"
                  aria-label="Discount code"
                  maxLength={24}
                  className="field min-w-0 flex-1 font-mono text-xs uppercase tracking-wider"
                />
                <Button type="submit" variant="secondary" size="md" disabled={applying}>
                  {applying ? "Checking" : "Apply"}
                </Button>
              </form>
            )}
            {codeError ? <p role="alert" className="text-xs text-clay">{codeError}</p> : null}
            {!codeError && discountNotice ? (
              <p role="status" className="text-xs text-clay">{discountNotice}</p>
            ) : null}
          </div>
        ) : null}

        <div className="mb-3 space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Subtotal</span>
            <span>{formatPrice(subtotal, settings.currency)}</span>
          </div>
          {appliedDiscount && discountAmount > 0 ? (
            <div className="flex justify-between font-medium text-moss">
              <span>Discount ({discountLabel || appliedDiscount.code})</span>
              <span>- {formatPrice(discountAmount, settings.currency)}</span>
            </div>
          ) : null}
          <div className="flex justify-between">
            <span className="text-muted">Delivery</span>
            <span>
              {items.length === 0
                ? "—"
                : deliveryFee === 0
                  ? "Free"
                  : formatPrice(deliveryFee, settings.currency)}
            </span>
          </div>
          <div className="flex justify-between border-t border-line/70 pt-1.5 text-base font-medium">
            <span>{discountAmount > 0 ? "Total Payable" : "Total"}</span>
            <span>{formatPrice(total, settings.currency)}</span>
          </div>
          {settings.deliveryTime ? (
            <p className="flex items-center gap-1.5 pt-1 text-xs text-muted">
              <Truck size={13} className="shrink-0 text-clay" />
              <span>Estimated delivery: {settings.deliveryTime}</span>
            </p>
          ) : null}
        </div>
        <WhatsAppCheckoutForm disabled={items.length === 0} onSubmit={placeOrder} />
      </div>
    </Drawer>
  );
}
