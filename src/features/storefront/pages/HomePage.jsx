import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import FeaturedCollection from "../components/FeaturedCollection";
import SearchField from "../../../components/common/SearchField";
import HeroBanner from "../components/HeroBanner";
import CategoryBar from "../components/CategoryBar";
import ProductGrid from "../components/ProductGrid";
import ProductDetailModal from "../components/ProductDetailModal";
import { NotificationOptInCard } from "../../../components/layout/NotificationOptIn";
import { useProducts } from "../../../context/ProductContext";
import { useDebounce } from "../../../hooks/useDebounce";

export default function HomePage() {
  const { products, loading, error } = useProducts();
  const [params, setParams] = useSearchParams();
  const category = params.get("category") || "All";
  const queryParam = params.get("q") || "";
  const [search, setSearch] = useState(queryParam);

  useEffect(() => {
    setSearch(queryParam);
  }, [queryParam]);

  const handleSearchChange = (nextValue) => {
    setSearch(nextValue);
    const trimmed = nextValue.trim();
    if ((params.get("q") || "") !== trimmed) {
      const next = new URLSearchParams(params);
      if (trimmed) next.set("q", trimmed);
      else next.delete("q");
      setParams(next, { replace: true });
    }
  };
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

  return (
    <main>
      <HeroBanner onQuickView={setActive} />
      <NotificationOptInCard />
      <FeaturedCollection onQuickView={setActive} />
      <section id="catalog" className="mx-auto max-w-6xl scroll-mt-28 px-4 pb-8">
        <div className="flex flex-col gap-5 border-t border-line pt-8">
          <div>
            <p className="text-xs uppercase leading-4 tracking-[0.18em] text-muted">Catalog</p>
            <h2 className="mt-2 font-display text-4xl leading-none tracking-tight">The edit</h2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="w-full sm:max-w-sm">
              <SearchField
                value={search}
                onChange={(event) => handleSearchChange(event.target.value)}
                placeholder="Search linen, leather, home"
                ariaLabel="Filter the edit"
                name="catalog-search"
              />
            </div>
            <div className="w-full sm:w-48">
              <label htmlFor="catalog-sort" className="mb-1.5 block text-sm font-medium leading-5">
                Sort
              </label>
              <select
                id="catalog-sort"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="field"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price, low</option>
                <option value="price-desc">Price, high</option>
                <option value="name">Name</option>
              </select>
            </div>
          </div>
          <CategoryBar />
          {error ? <p className="text-sm text-clay">{error}</p> : null}
          <ProductGrid products={visible} loading={loading} onQuickView={setActive} filterKey={`${category}|${sort}`} />
        </div>
      </section>
      <ProductDetailModal product={active} onClose={() => setActive(null)} />
    </main>
  );
}
