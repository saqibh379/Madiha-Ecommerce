import ProductCard from "./ProductCard";
import { ProductCardSkeleton } from "../../../components/common/Skeleton";

export default function ProductGrid({ products, loading, onQuickView }) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <ProductCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (!products.length) {
    return (
      <div className="rounded-3xl border border-dashed border-line bg-foam px-6 py-16 text-center">
        <p className="font-display text-3xl">Nothing in this edit</p>
        <p className="mt-2 text-sm text-muted">Try another room, or clear the search.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3">
      {products.map((product) => (
        <ProductCard key={product._id} product={product} onQuickView={onQuickView} />
      ))}
    </div>
  );
}
