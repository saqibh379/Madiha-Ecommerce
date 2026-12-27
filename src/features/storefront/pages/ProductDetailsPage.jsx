import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, Minus, Plus, Truck } from "lucide-react";
import ProductImage from "../../../components/common/ProductImage";
import Button from "../../../components/common/Button";
import { useProducts } from "../../../context/ProductContext";
import { useCart } from "../../../context/CartContext";
import { useSettings } from "../../../context/SettingsContext";
import { useAddedFlash } from "../../../hooks/useAddedFlash";
import { formatPrice } from "../../../utils/currency";
import ProductCard from "../components/ProductCard";
import ProductDetailModal from "../components/ProductDetailModal";

export default function ProductDetailsPage() {
  const { id } = useParams();
  const { products, loading } = useProducts();
  const { addItem } = useCart();
  const { settings } = useSettings();
  const [qty, setQty] = useState(1);
  const [selectedImg, setSelectedImg] = useState(0);
  const [active, setActive] = useState(null);
  const [limitMessage, setLimitMessage] = useState("");
  const { added, flash } = useAddedFlash();

  useEffect(() => {
    setSelectedImg(0);
    setQty(1);
  }, [id]);

  useEffect(() => {
    if (!limitMessage) return undefined;
    const timer = window.setTimeout(() => setLimitMessage(""), 2200);
    return () => window.clearTimeout(timer);
  }, [limitMessage]);

  const product = products.find((item) => item._id === id);
  const related = useMemo(
    () => products.filter((item) => product && item.category === product.category && item._id !== product._id).slice(0, 3),
    [products, product],
  );

  if (loading) {
    return <main className="mx-auto max-w-6xl px-4 py-16 text-sm text-muted">Opening the piece...</main>;
  }

  if (!product) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-4xl">This piece has left the edit</h1>
        <Link to="/" className="mt-4 inline-block text-sm underline">
          Back to the shop
        </Link>
      </main>
    );
  }

  const soldOut = product.stock <= 0;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <p className="text-sm text-muted">
        <Link to="/" className="hover:text-ink">Shop</Link>
        <span> / {product.category}</span>
      </p>
      <div className="mt-4 grid gap-8 md:grid-cols-2">
        <div className="space-y-3">
          <ProductImage
            src={product.images?.[selectedImg] || product.images?.[0]}
            alt={product.name}
            fit={product.imageFit}
            loading="eager"
            className="aspect-[4/5] w-full rounded-[2rem]"
          />
          {product.images?.length > 1 ? (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {product.images.map((src, index) => (
                <button
                  key={`${src.slice(0, 24)}-${index}`}
                  type="button"
                  onClick={() => setSelectedImg(index)}
                  aria-label={`View image ${index + 1}`}
                  className={`overflow-hidden rounded-2xl border-2 transition ${
                    selectedImg === index ? "border-ink" : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  <ProductImage
                    src={src}
                    alt={`${product.name} thumbnail ${index + 1}`}
                    fit={product.imageFit}
                    className="h-16 w-14 shrink-0"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div>
          <p className="text-xs uppercase leading-4 tracking-[0.18em] text-muted">{product.sku}</p>
          <h1 className="mt-2 font-display text-5xl leading-none tracking-tight">{product.name}</h1>
          <p className="mt-4 text-lg leading-6">
            {formatPrice(product.price, settings.currency)}
            {product.compareAtPrice > product.price ? (
              <span className="ml-2 text-sm text-muted line-through">
                {formatPrice(product.compareAtPrice, settings.currency)}
              </span>
            ) : null}
          </p>
          <p className="mt-4 max-w-prose text-sm leading-7 text-muted">{product.description}</p>
          <p className="mt-4 text-sm leading-5">{soldOut ? "Sold out — the desk can restock it." : `${product.stock} ready to send`}</p>
          {settings.deliveryTime ? (
            <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-muted">
              <Truck size={14} className="shrink-0 text-clay" />
              <span>{settings.deliveryTime}</span>
            </p>
          ) : null}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="inline-flex h-11 items-center rounded-full border border-line bg-foam">
              <button type="button" className="grid h-11 w-11 place-items-center" aria-label="Decrease quantity" onClick={() => setQty((value) => Math.max(1, value - 1))}>
                <Minus size={15} />
              </button>
              <span className="w-8 text-center text-sm leading-5">{qty}</span>
              <button type="button" className="grid h-11 w-11 place-items-center" aria-label="Increase quantity" onClick={() => setQty((value) => Math.min(product.stock || 1, value + 1))}>
                <Plus size={15} />
              </button>
            </div>
            <Button
              disabled={soldOut}
              className="active:scale-95"
              onClick={() => {
                const result = addItem(product, qty);
                if (result?.ok) {
                  setLimitMessage("");
                  flash();
                } else if (result?.message) {
                  setLimitMessage(result.message);
                }
              }}
            >
              {added ? (
                <>
                  <Check size={16} />
                  Added
                </>
              ) : (
                "Add to bag"
              )}
            </Button>
          </div>
          {limitMessage ? <p role="status" className="mt-2 text-xs text-clay">{limitMessage}</p> : null}
        </div>
      </div>
      {related.length ? (
        <section className="mt-12 border-t border-line pt-10">
          <h2 className="font-display text-3xl">Also in {product.category}</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
            {related.map((item) => (
              <ProductCard key={item._id} product={item} onQuickView={setActive} />
            ))}
          </div>
        </section>
      ) : null}
      <ProductDetailModal product={active} onClose={() => setActive(null)} />
    </main>
  );
}
