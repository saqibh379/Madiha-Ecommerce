import { Copy, Pencil, Star, Trash2 } from "lucide-react";
import Badge from "../../../components/common/Badge";
import ProductImage from "../../../components/common/ProductImage";
import { formatPrice } from "../../../utils/currency";
import QuickStockEditor from "./QuickStockEditor";

export default function ProductTable({
  products,
  currency,
  onEdit,
  onDuplicate,
  onDelete,
  onQuickSave,
  onToggleFeatured,
  onToggleActive,
  onToggleSoldOut,
}) {
  if (!products.length) {
    return (
      <p className="rounded-3xl border border-dashed border-line bg-foam px-4 py-10 text-center text-sm text-muted">
        No pieces match this filter.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-3xl border border-line bg-foam">
      <table className="w-full min-w-[820px] text-left text-sm">
        <thead className="border-b border-line text-xs uppercase tracking-[0.14em] text-muted">
          <tr>
            <th className="px-4 py-3 font-medium">Piece</th>
            <th className="px-4 py-3 font-medium">Quick status</th>
            <th className="px-4 py-3 font-medium">Stock and price</th>
            <th className="px-4 py-3 font-medium text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const isActive = product.active !== false;
            const isSoldOut = product.stock <= 0;
            const isFeatured = Boolean(product.isFeatured ?? product.featured);
            const discountPct =
              Number(product.compareAtPrice) > Number(product.price) && Number(product.price) > 0
                ? Math.round(
                    ((Number(product.compareAtPrice) - Number(product.price)) /
                      Number(product.compareAtPrice)) *
                      100,
                  )
                : 0;
            return (
              <tr key={product._id} className="border-b border-line last:border-0">
                <td className="px-4 py-4">
                  <div className="flex items-center gap-3">
                    <ProductImage
                      src={product.images?.[0]}
                      alt={product.name}
                      fit={product.imageFit}
                      className="h-14 w-11 shrink-0 rounded-lg border border-line"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{product.name}</p>
                      <p className="text-xs text-muted">
                        {product.category} · {product.sku}
                        {product.images?.length > 1 ? ` · ${product.images.length} photos` : ""}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                        <span>{formatPrice(product.price, currency)}</span>
                        {discountPct > 0 ? <Badge tone="moss">{discountPct}% Off</Badge> : null}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-4">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleActive(product)}
                      className="transition active:scale-95"
                      title="Click to toggle visibility"
                    >
                      {isActive ? <Badge tone="moss">Live</Badge> : <Badge tone="line">Hidden</Badge>}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSoldOut(product)}
                      className="transition active:scale-95"
                      title={isSoldOut ? "Click to restock 5" : "Click to mark sold out"}
                    >
                      {isSoldOut ? <Badge tone="clay">Sold out</Badge> : <Badge tone="neutral">In stock</Badge>}
                    </button>
                  </div>
                </td>
                <td className="px-4 py-4">
                  <QuickStockEditor product={product} onSave={onQuickSave} />
                </td>
                <td className="px-4 py-4">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleFeatured(product)}
                      className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand"
                      aria-label={isFeatured ? `Remove ${product.name} from featured` : `Feature ${product.name}`}
                      aria-pressed={isFeatured}
                      title="Toggle featured"
                    >
                      <Star size={15} className={isFeatured ? "fill-clay text-clay" : "text-muted"} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicate(product)}
                      className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand"
                      aria-label={`Duplicate ${product.name}`}
                      title="Duplicate product"
                    >
                      <Copy size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(product)}
                      className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand"
                      aria-label={`Edit ${product.name}`}
                      title="Edit product"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(product)}
                      className="grid h-9 w-9 place-items-center rounded-full text-clay hover:bg-sand"
                      aria-label={`Delete ${product.name}`}
                      title="Delete product"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
