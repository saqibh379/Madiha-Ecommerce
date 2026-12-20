import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import HeroMedia from "./HeroMedia";
import { useHero } from "../../../context/HeroContext";
import { useProducts } from "../../../context/ProductContext";
import { useSettings } from "../../../context/SettingsContext";
import { useReducedMotion } from "../../../hooks/useReducedMotion";
import { formatPrice } from "../../../utils/currency";

function activeDeck(hero) {
  const slides = [...(hero?.slides || [])].sort((a, b) => a.order - b.order);
  const live = slides.filter((slide) => slide.isActive && slide.mediaUrl);
  if (live.length) return live;
  const fallback = slides.find((slide) => slide.mediaUrl);
  return fallback ? [fallback] : [];
}

export default function HeroBanner({ onQuickView }) {
  const { hero } = useHero();
  const { products } = useProducts();
  const { settings } = useSettings();
  const reduced = useReducedMotion();
  const navigate = useNavigate();
  const deck = activeDeck(hero);
  const videoMode = hero.mode === "video";
  const filmUrl = hero.video?.mediaUrl || "";
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragX, setDragX] = useState(null);

  const count = videoMode ? 1 : Math.max(deck.length, 1);
  const slide = deck[index] || deck[0];
  const copy = videoMode ? hero.video : slide;
  const linked = products.find((product) => product._id === copy?.linkedProductId && product.active !== false);

  useEffect(() => {
    setIndex(0);
  }, [hero.mode, hero.updatedAt, deck.length]);

  useEffect(() => {
    if (videoMode || reduced || paused || !hero.autoSlide || deck.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % deck.length);
    }, hero.slideIntervalMs || 5000);
    return () => window.clearInterval(timer);
  }, [videoMode, reduced, paused, hero.autoSlide, hero.slideIntervalMs, deck.length]);

  const go = (target, category, productId) => {
    if (target === "product") {
      const product = products.find((item) => item._id === productId);
      if (product && onQuickView) onQuickView(product);
      return;
    }
    if (target === "category" && category) {
      navigate({ pathname: "/", search: `?category=${encodeURIComponent(category)}` });
    } else {
      navigate("/");
    }
    window.setTimeout(() => {
      document.getElementById("catalog")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    }, 40);
  };

  const step = (direction) => {
    if (deck.length < 2) return;
    setIndex((current) => (current + direction + deck.length) % deck.length);
  };

  const onPointerDown = (event) => {
    if (event.target.closest("button, a")) return;
    setDragX(event.clientX);
  };

  const onPointerUp = (event) => {
    if (dragX == null) return;
    const delta = event.clientX - dragX;
    if (delta > 48) step(-1);
    if (delta < -48) step(1);
    setDragX(null);
  };

  return (
    <section
      className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-6 pt-8 md:grid-cols-[1.1fr_0.9fr] md:pt-14"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") step(1);
        if (event.key === "ArrowLeft") step(-1);
      }}
    >
      <div
        key={copy?.title || "hero"}
        className={`flex min-h-[21.5rem] flex-col justify-center sm:min-h-[18.5rem] md:min-h-0 ${reduced ? "" : "motion-fade"}`}
      >
        <p className="text-xs uppercase leading-4 tracking-[0.18em] text-clay">{copy?.eyebrow || "The spring edit"}</p>
        <h1 className="mt-3 font-display text-5xl leading-[0.95] tracking-tight text-ink sm:text-6xl">
          {copy?.title || settings.tagline}
        </h1>
        {copy?.subtitle ? <p className="mt-4 max-w-md text-base leading-7 text-muted">{copy.subtitle}</p> : null}
        <div className="mt-7 flex flex-wrap gap-3">
          {copy?.primaryCtaLabel ? (
            <button
              type="button"
              onClick={() => go(copy.primaryCtaTarget, copy.primaryCtaCategory, copy.linkedProductId)}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-5 text-sm text-foam"
            >
              {copy.primaryCtaLabel}
              <ArrowRight size={16} />
            </button>
          ) : null}
          {copy?.secondaryCtaLabel && copy.secondaryCtaCategory ? (
            <button
              type="button"
              onClick={() => go("category", copy.secondaryCtaCategory)}
              className="inline-flex h-12 items-center rounded-full border border-line bg-foam px-5 text-sm"
            >
              {copy.secondaryCtaLabel}
            </button>
          ) : null}
        </div>
      </div>

      <div
        className="relative"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => setDragX(null)}
      >
        <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-sand">
          {videoMode ? (
            <HeroMedia
              mediaType={filmUrl ? "video" : "image"}
              mediaUrl={filmUrl || hero.video?.posterUrl}
              posterUrl={hero.video?.posterUrl}
              title={hero.video?.title}
              active
              showMute={Boolean(filmUrl)}
            />
          ) : slide ? (
            deck.map((item, itemIndex) => (
              <div
                key={item.id}
                className={`absolute inset-0 ${reduced ? "" : "transition-opacity duration-700 ease-out"} ${
                  itemIndex === index ? "opacity-100" : "pointer-events-none opacity-0"
                }`}
              >
                <HeroMedia
                  mediaType={item.mediaType}
                  mediaUrl={item.mediaUrl}
                  posterUrl={item.posterUrl}
                  title={item.title}
                  active={itemIndex === index}
                  showMute={item.mediaType === "video"}
                />
              </div>
            ))
          ) : (
            <HeroMedia mediaType="image" mediaUrl="" posterUrl="" title={settings.tagline} />
          )}

          {linked ? (
            <button
              type="button"
              onClick={() => onQuickView?.(linked)}
              className="absolute bottom-4 left-4 right-4 z-10 rounded-2xl border border-white/40 bg-foam/80 p-4 text-left backdrop-blur-md"
            >
              <p className="text-xs uppercase leading-4 tracking-[0.16em] text-muted">{linked.category}</p>
              <div className="mt-1.5 flex items-end justify-between gap-3">
                <p className="font-display text-2xl leading-none">{linked.name}</p>
                <p className="text-sm">{formatPrice(linked.price, settings.currency)}</p>
              </div>
            </button>
          ) : videoMode && copy?.title ? (
            <div className="absolute bottom-4 left-4 right-4 z-10 rounded-2xl border border-white/40 bg-foam/80 p-4 backdrop-blur-md">
              <p className="text-xs uppercase leading-4 tracking-[0.16em] text-muted">{copy.eyebrow}</p>
              <p className="mt-1.5 font-display text-2xl leading-none">{copy.title}</p>
            </div>
          ) : null}
        </div>

        {deck.length > 1 && !videoMode ? (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              className="absolute left-3 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-foam/90 text-ink shadow-sm"
              aria-label="Previous hero slide"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              className="absolute right-3 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-foam/90 text-ink shadow-sm"
              aria-label="Next hero slide"
            >
              <ChevronRight size={18} />
            </button>
            <div className="mt-3 flex justify-center gap-2">
              {deck.map((item, itemIndex) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Show slide ${itemIndex + 1} of ${count}`}
                  aria-current={itemIndex === index}
                  onClick={() => setIndex(itemIndex)}
                  className={`h-2 rounded-full transition-all duration-300 ${itemIndex === index ? "w-6 bg-ink" : "w-2 bg-line"}`}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
