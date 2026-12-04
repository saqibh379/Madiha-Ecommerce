import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import ProductImage from "../../../components/common/ProductImage";
import { useSettings } from "../../../context/SettingsContext";
import { formatPrice } from "../../../utils/currency";

export default function HeroBanner({ product }) {
  const { settings } = useSettings();

  return (
    <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-6 pt-8 md:grid-cols-[1.1fr_0.9fr] md:pt-14">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-clay">The spring edit</p>
        <h1 className="mt-3 font-display text-5xl leading-[0.95] text-ink sm:text-6xl">
          {settings.tagline}
        </h1>
        <p className="mt-5 max-w-md text-base leading-7 text-muted">
          Twelve pieces for the week: linen, leather, and a few things for the house.
          Choose what you want, then send the order on WhatsApp.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <a href="#catalog" className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-5 text-sm text-foam">
            Browse the edit
            <ArrowRight size={16} />
          </a>
          <Link to="/?category=Apparel" className="inline-flex h-12 items-center rounded-full border border-line bg-foam px-5 text-sm">
            Apparel
          </Link>
        </div>
      </div>
      {product ? (
        <Link to={`/product/${product._id}`} className="relative block">
          <ProductImage
            src={product.images?.[0]}
            alt={product.name}
            className="aspect-[4/5] w-full rounded-[2rem] object-cover"
          />
          <div className="absolute bottom-4 left-4 right-4 rounded-2xl border border-white/40 bg-foam/80 p-4 backdrop-blur-md">
            <p className="text-xs uppercase tracking-[0.16em] text-muted">{product.category}</p>
            <div className="mt-1 flex items-end justify-between gap-3">
              <p className="font-display text-2xl leading-none">{product.name}</p>
              <p className="text-sm">{formatPrice(product.price, settings.currency)}</p>
            </div>
          </div>
        </Link>
      ) : null}
    </section>
  );
}
