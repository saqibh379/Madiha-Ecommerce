import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import FeaturedCollection from "../components/FeaturedCollection";
import HeroBanner from "../components/HeroBanner";
import CategoryBar from "../components/CategoryBar";
import ProductGrid from "../components/ProductGrid";
import ProductDetailModal from "../components/ProductDetailModal";
import { useProducts } from "../../../context/ProductContext";
import { useDebounce } from "../../../hooks/useDebounce";

export default function HomePage() {
  const { products, loading, error } = useProducts();
  const [params] = useSearchParams();
  const category = params.get("category") || "All";
  const queryParam = params.get("q") || "";
  const [search, setSearch] = useState(queryParam);

  useEffect(() => {
    setSearch(queryParam);
  }, [queryParam]);
  const [sort, setSort] = useState("featured");
  const [active, setActive] = useState(null);
  const debounced = useDebounce(search, 250);

  const visible = useMemo(() => {
    const query = debounced.trim().toLowerCase();
    let list = products.filter((product) => product.active !== false);
    if (category !== "All") list = list.filter((product) => product.category === category);
    if (query) {
      list = list.filter((product) =>
        `${product.name} ${product.category} ${product.description} ${product.sku}`.toLowerCase().includes(query),
      );
    }
    const sorted = [...list];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "featured") {
      sorted.sort((a, b) => Number(Boolean(b.isFeatured ?? b.featured)) - Number(Boolean(a.isFeatured ?? a.featured)));
    }
    return sorted;
  }, [products, category, debounced, sort]);

  const featured = products.find((product) => (product.isFeatured ?? product.featured) && product.stock > 0) || products[0];

  return (
    <main>
      <HeroBanner product={featured} />
      <FeaturedCollection onQuickView={setActive} />
      <section id="catalog" className="mx-auto max-w-6xl px-4 pb-8">
        <div className="flex flex-col gap-4 border-t border-line pt-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-muted">Catalog</p>
              <h2 className="font-display text-4xl">The edit</h2>
            </div>
            <label className="text-sm text-muted">
              Sort
              <select value={sort} onChange={(event) => setSort(event.target.value)} className="field ml-2 h-10 w-auto">
                <option value="featured">Featured</option>
                <option value="price-asc">Price, low</option>
                <option value="price-desc">Price, high</option>
                <option value="name">Name</option>
              </select>
            </label>
          </div>
          <div className="relative md:max-w-sm">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search linen, leather, home"
              aria-label="Filter the edit"
              className="field pl-9"
            />
          </div>
          <CategoryBar />
          {error ? <p className="text-sm text-clay">{error}</p> : null}
          <ProductGrid products={visible} loading={loading} onQuickView={setActive} />
        </div>
      </section>
      <ProductDetailModal product={active} onClose={() => setActive(null)} />
    </main>
  );
}
