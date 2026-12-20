import { Pencil, Star, Trash2 } from "lucide-react";
import Badge from "../../../components/common/Badge";
import ProductImage from "../../../components/common/ProductImage";
import { formatPrice } from "../../../utils/currency";
import QuickStockEditor from "./QuickStockEditor";

export default function ProductTable({ products, currency, onEdit, onDelete, onQuickSave, onToggleFeatured }) {
  if (!products.length) {
    return <p className="rounded-3xl border border-dashed border-line bg-foam px-4 py-10 text-center text-sm text-muted">No pieces match this filter.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-3xl border border-line bg-foam">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-line text-xs uppercase tracking-[0.14em] text-muted">
          <tr>
            <th className="px-4 py-3 font-medium">Piece</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Stock and price</th>
            <th className="px-4 py-3 font-medium" />
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product._id} className="border-b border-line last:border-0">
              <td className="px-4 py-4">
                <div className="flex items-center gap-3">
                  <ProductImage
                    src={product.images?.[0]}
                    alt={product.name}
                    fit={product.imageFit}
                    className="h-12 w-10 shrink-0 rounded-lg border border-line"
                  />
                  <div className="min-w-0">
                    <p className="font-medium">{product.name}</p>
                    <p className="text-xs text-muted">{product.category} · {product.sku}</p>
                  </div>
                </div>
              </td>
              <td className="px-4 py-4">
                <div className="flex flex-wrap gap-2">
                  {product.active === false ? <Badge tone="line">Hidden</Badge> : <Badge tone="moss">Live</Badge>}
                  {product.stock <= 0 ? <Badge tone="clay">Sold out</Badge> : null}
                  {(product.isFeatured ?? product.featured) ? <Badge>Featured</Badge> : null}
                </div>
                <p className="mt-2 text-xs text-muted">Listed {formatPrice(product.price, currency)}</p>
              </td>
              <td className="px-4 py-4">
                <QuickStockEditor product={product} onSave={onQuickSave} />
              </td>
              <td className="px-4 py-4">
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleFeatured(product._id, !(product.isFeatured ?? product.featured))}
                    className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand"
                    aria-label={(product.isFeatured ?? product.featured) ? `Remove ${product.name} from featured` : `Feature ${product.name}`}
                    aria-pressed={Boolean(product.isFeatured ?? product.featured)}
                  >
                    <Star size={15} className={(product.isFeatured ?? product.featured) ? "fill-clay text-clay" : "text-muted"} />
                  </button>
                  <button type="button" onClick={() => onEdit(product)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand" aria-label={`Edit ${product.name}`}>
                    <Pencil size={15} />
                  </button>
                  <button type="button" onClick={() => onDelete(product)} className="grid h-9 w-9 place-items-center rounded-full text-clay hover:bg-sand" aria-label={`Delete ${product.name}`}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
