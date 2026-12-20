import { ChevronRight, ShoppingBag } from "lucide-react";
import { useCart } from "../../context/CartContext";
import { useSettings } from "../../context/SettingsContext";
import { formatPrice } from "../../utils/currency";

export default function FloatingCartBar({ mounted, visible }) {
  const { count, subtotal, openCart, pulse } = useCart();
  const { settings } = useSettings();

  if (!mounted) return null;

  const label = count === 1 ? "1 item in cart" : `${count} items in cart`;
  const price = formatPrice(subtotal, settings.currency);

  return (
    <div
      className={`fixed inset-x-3 z-[45] mx-auto max-w-lg bottom-[calc(4.5rem+env(safe-area-inset-bottom))] transition duration-300 ease-out md:bottom-6 ${
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
      }`}
    >
      <button
        type="button"
        onClick={openCart}
        aria-label={`${label}, ${price}. View cart`}
        className="flex w-full items-center gap-3 rounded-full bg-ink px-3 py-2.5 text-left text-foam shadow-[0_16px_40px_-18px_rgba(28,25,21,0.65)]"
      >
        <span key={pulse} className={`flex min-w-0 flex-1 items-center gap-3 ${pulse > 0 ? "motion-pop" : ""}`}>
          <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10">
            <ShoppingBag size={18} />
            <span
              className={`absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-clay px-1 text-[11px] font-medium leading-none text-white ${
                pulse > 0 ? "motion-badge-pop" : ""
              }`}
            >
              {count}
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium leading-5">{label}</span>
            <span className="block text-xs leading-4 text-foam/75">{price}</span>
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-0.5 text-sm font-medium leading-5">
          View Cart
          <ChevronRight size={16} aria-hidden="true" />
        </span>
      </button>
    </div>
  );
}
