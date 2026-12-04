import ProductCard from "./ProductCard";
import { useProducts } from "../../../context/ProductContext";
import { usePromotions } from "../../../context/PromotionContext";

export function isFeaturedProduct(product) {
  return Boolean(product?.isFeatured ?? product?.featured) && product?.active !== false;
}

export default function FeaturedCollection({ onQuickView }) {
  const { products, loading } = useProducts();
  const { promotions } = usePromotions();
  if (!promotions.featuredSectionEnabled || loading) return null;
  const items = products.filter(isFeaturedProduct);
  if (!items.length) return null;

  return (
    <section id="featured" className="mx-auto max-w-6xl px-4 pb-4 pt-10">
      <p className="text-xs uppercase tracking-[0.18em] text-muted">Spotlight</p>
      <h2 className="font-display text-4xl">Featured collection</h2>
      <div className="no-scrollbar mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible xl:grid-cols-4">
        {items.map((product) => (
          <div key={product._id} className="w-[74%] shrink-0 snap-start sm:w-[46%] md:w-auto">
            <ProductCard product={product} onQuickView={onQuickView} />
          </div>
        ))}
      </div>
    </section>
  );
}
