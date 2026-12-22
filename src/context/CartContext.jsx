import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { appConfig } from "../config/appConfig";
import { sanitizeStored } from "../utils/security";
import { evaluateDiscount } from "../utils/discount";
import { formatPrice } from "../utils/currency";
import { validateDiscountCode } from "../services/discountService";
import { useProducts } from "./ProductContext";
import { useSettings } from "./SettingsContext";

const CartContext = createContext(null);

function readCart() {
  try {
    const parsed = sanitizeStored(JSON.parse(localStorage.getItem(appConfig.storageKeys.cart) || "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const { products } = useProducts();
  const { settings } = useSettings();
  const [items, setItems] = useState(readCart);
  const [appliedDiscount, setAppliedDiscount] = useState(null);
  const [discountNotice, setDiscountNotice] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [pulse, setPulse] = useState(0);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    try {
      localStorage.setItem(appConfig.storageKeys.cart, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors so cart interactions remain responsive
    }
  }, [items]);

  useEffect(() => {
    if (!products.length) return;
    setItems((current) => {
      const next = current.flatMap((item) => {
        const product = products.find((entry) => entry._id === item.productId);
        if (!product || product.active === false) return [];
        const qty = Math.min(item.qty, product.stock);
        if (qty <= 0) return [];
        return [
          {
            productId: product._id,
            name: product.name,
            price: product.price,
            image: product.images?.[0] || "",
            imageFit: product.imageFit === "contain" ? "contain" : "cover",
            stock: product.stock,
            qty,
          },
        ];
      });
      return JSON.stringify(next) === JSON.stringify(current) ? current : next;
    });
  }, [products]);

  const addItem = useCallback((product, qty = 1) => {
    if (!product || product.stock <= 0 || product.active === false) {
      return { ok: false, message: "This piece is sold out." };
    }
    const existing = itemsRef.current.find((item) => item.productId === product._id);
    if (existing && existing.qty >= product.stock) {
      return { ok: false, message: "That's all we have in stock." };
    }
    setItems((current) => {
      const currentItem = current.find((item) => item.productId === product._id);
      const desired = (currentItem?.qty || 0) + qty;
      const nextQty = Math.min(desired, product.stock);
      const entry = {
        productId: product._id,
        name: product.name,
        price: product.price,
        image: product.images?.[0] || "",
        imageFit: product.imageFit === "contain" ? "contain" : "cover",
        stock: product.stock,
        qty: nextQty,
      };
      if (currentItem) {
        return current.map((item) => (item.productId === product._id ? entry : item));
      }
      return [...current, entry];
    });
    setPulse((value) => value + 1);
    return { ok: true };
  }, []);

  const updateQty = useCallback((productId, qty) => {
    setItems((current) =>
      current.flatMap((item) => {
        if (item.productId !== productId) return [item];
        const nextQty = Math.max(0, Math.min(Number(qty) || 0, item.stock));
        if (nextQty <= 0) return [];
        return [{ ...item, qty: nextQty }];
      }),
    );
  }, []);

  const removeItem = useCallback((productId) => {
    setItems((current) => current.filter((item) => item.productId !== productId));
  }, []);

  const clear = useCallback(() => {
    setItems([]);
    setAppliedDiscount(null);
    setDiscountNotice("");
  }, []);
  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);
  const clearDiscountNotice = useCallback(() => setDiscountNotice(""), []);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  const discountEvaluation = useMemo(() => {
    if (!appliedDiscount) return null;
    return evaluateDiscount(appliedDiscount, subtotal, (amount) =>
      formatPrice(amount, settings.currency),
    );
  }, [appliedDiscount, subtotal, settings.currency]);

  useEffect(() => {
    if (!appliedDiscount) return;
    if (items.length === 0) {
      setAppliedDiscount(null);
      setDiscountNotice("");
      return;
    }
    if (discountEvaluation && !discountEvaluation.ok) {
      const code = appliedDiscount.code;
      setAppliedDiscount(null);
      setDiscountNotice(`Code ${code} removed: ${discountEvaluation.message}`);
    }
  }, [items.length, appliedDiscount, discountEvaluation]);

  useEffect(() => {
    if (!isOpen || !appliedDiscount?.code || items.length === 0) return;
    let cancelled = false;
    validateDiscountCode(appliedDiscount.code, subtotal, settings.currency).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setAppliedDiscount(null);
        setDiscountNotice(`Code ${appliedDiscount.code} removed: ${result.message}`);
      } else if (result.discount) {
        setAppliedDiscount(result.discount);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, appliedDiscount?.code, subtotal, items.length, settings.currency]);

  const applyDiscountCode = useCallback(
    async (rawCode) => {
      const result = await validateDiscountCode(rawCode, subtotal, settings.currency);
      if (!result.ok) {
        return { ok: false, message: result.message || "Invalid discount code." };
      }
      setDiscountNotice("");
      setAppliedDiscount(result.discount);
      return { ok: true, code: result.code, label: result.label, discountAmount: result.discountAmount };
    },
    [subtotal, settings.currency],
  );

  const removeDiscountCode = useCallback(() => {
    setAppliedDiscount(null);
    setDiscountNotice("");
  }, []);

  const discountAmount = discountEvaluation?.ok ? discountEvaluation.discountAmount : 0;
  const discountLabel = discountEvaluation?.ok ? discountEvaluation.label : "";
  const threshold = Number(settings.freeDeliveryThreshold) || 0;
  const baseFee = Number(settings.deliveryFee) || 0;
  const deliveryFee = items.length && threshold > 0 && subtotal >= threshold ? 0 : items.length ? baseFee : 0;
  const total = Math.max(0, subtotal - discountAmount + deliveryFee);
  const count = items.reduce((sum, item) => sum + item.qty, 0);

  const value = useMemo(
    () => ({
      items,
      count,
      subtotal,
      appliedDiscount: discountEvaluation?.ok ? appliedDiscount : null,
      discountAmount,
      discountLabel,
      discountNotice,
      clearDiscountNotice,
      applyDiscountCode,
      removeDiscountCode,
      deliveryFee,
      total,
      isOpen,
      pulse,
      addItem,
      updateQty,
      removeItem,
      clear,
      openCart,
      closeCart,
    }),
    [
      items,
      count,
      subtotal,
      appliedDiscount,
      discountEvaluation,
      discountAmount,
      discountLabel,
      discountNotice,
      clearDiscountNotice,
      applyDiscountCode,
      removeDiscountCode,
      deliveryFee,
      total,
      isOpen,
      pulse,
      addItem,
      updateQty,
      removeItem,
      clear,
      openCart,
      closeCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider");
  return context;
}
