import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ProductCard from "./ProductCard";
import { useProducts } from "../../../context/ProductContext";
import { usePromotions } from "../../../context/PromotionContext";
import { useHero } from "../../../context/HeroContext";
import { useReducedMotion } from "../../../hooks/useReducedMotion";

export function isFeaturedProduct(product) {
  return Boolean(product?.isFeatured ?? product?.featured) && product?.active !== false;
}

function usePerView() {
  const [perView, setPerView] = useState(1);

  useEffect(() => {
    const update = () => {
      const width = window.innerWidth;
      if (width >= 768) setPerView(3);
      else if (width >= 640) setPerView(2);
      else setPerView(1);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return perView;
}

export default function FeaturedCollection({ onQuickView }) {
  const { products, loading } = useProducts();
  const { promotions } = usePromotions();
  const { hero } = useHero();
  const reduced = useReducedMotion();
  const perView = usePerView();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [instant, setInstant] = useState(false);
  const [dragX, setDragX] = useState(null);
  const pauses = useState({ hover: false, focus: false, drag: false })[0];
  const slider = hero.productSlider;
  const items = products.filter((product) => {
    if (product.active === false) return false;
    return slider?.source === "all" ? true : isFeaturedProduct(product);
  });

  useEffect(() => {
    setIndex(0);
  }, [slider?.source, items.length, perView]);

  const hold = (key, value) => {
    pauses[key] = value;
    setPaused(pauses.hover || pauses.focus || pauses.drag);
  };

  useEffect(() => {
    if (index < items.length) return undefined;
    const timer = window.setTimeout(() => {
      setInstant(true);
      setIndex(0);
    }, reduced ? 0 : 700);
    return () => window.clearTimeout(timer);
  }, [index, items.length, reduced]);

  useEffect(() => {
    if (!instant) return undefined;
    const frame = window.requestAnimationFrame(() => setInstant(false));
    return () => window.cancelAnimationFrame(frame);
  }, [instant]);

  useEffect(() => {
    if (!slider?.autoSlide || reduced || paused || items.length <= perView) return undefined;
    const timer = window.setInterval(() => {
      setIndex((current) => current + 1);
    }, slider.intervalMs || 3500);
    return () => window.clearInterval(timer);
  }, [slider?.autoSlide, slider?.intervalMs, reduced, paused, items.length, perView]);

  if (!promotions.featuredSectionEnabled || loading || !items.length) return null;

  const sliding = Boolean(slider?.autoSlide) && items.length > perView;
  const loopCount = items.length + perView;
  const step = (direction) => setIndex((current) => (current + direction + items.length) % items.length);
  const onPointerDown = (event) => {
    if (event.target.closest("button, a")) return;
    hold("drag", true);
    setDragX(event.clientX);
  };
  const onPointerUp = (event) => {
    if (dragX != null) {
      const delta = event.clientX - dragX;
      if (delta > 48) step(-1);
      if (delta < -48) step(1);
    }
    setDragX(null);
    hold("drag", false);
  };

  return (
    <section
      id="featured"
      className="mx-auto max-w-6xl scroll-mt-28 px-4 pb-2 pt-10"
      onMouseEnter={() => sliding && hold("hover", true)}
      onMouseLeave={() => sliding && hold("hover", false)}
      onFocusCapture={() => sliding && hold("focus", true)}
      onBlurCapture={(event) => {
        if (sliding && !event.currentTarget.contains(event.relatedTarget)) hold("focus", false);
      }}
    >
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase leading-4 tracking-[0.18em] text-muted">Spotlight</p>
          <h2 className="mt-2 font-display text-4xl leading-none tracking-tight">Featured collection</h2>
        </div>
        {sliding && items.length > perView ? (
          <div className="hidden gap-2 sm:flex">
            <button type="button" onClick={() => step(-1)} className="grid h-10 w-10 place-items-center rounded-full border border-line bg-foam" aria-label="Previous products">
              <ChevronLeft size={18} />
            </button>
            <button type="button" onClick={() => step(1)} className="grid h-10 w-10 place-items-center rounded-full border border-line bg-foam" aria-label="Next products">
              <ChevronRight size={18} />
            </button>
          </div>
        ) : null}
      </div>

      {sliding ? (
        <div
          className="mt-5 overflow-hidden"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            setDragX(null);
            hold("drag", false);
          }}
        >
          <div
            className={`flex ${reduced || instant ? "" : "transition-transform duration-700 ease-out"}`}
            style={{
              width: `${(loopCount / perView) * 100}%`,
              transform: `translateX(-${(Math.min(index, items.length) * 100) / loopCount}%)`,
            }}
          >
            {items.concat(items.slice(0, perView)).map((product, itemIndex) => (
              <div key={`${product._id}-${itemIndex}`} className="min-w-0 shrink-0 px-2" style={{ flexBasis: `${100 / loopCount}%` }}>
                <ProductCard product={product} onQuickView={onQuickView} />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="no-scrollbar mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible xl:grid-cols-4">
          {items.map((product) => (
            <div key={product._id} className="w-[74%] shrink-0 snap-start sm:w-[46%] md:w-auto">
              <ProductCard product={product} onQuickView={onQuickView} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
