import { useSearchParams } from "react-router-dom";
import { useProducts } from "../../../context/ProductContext";

export default function CategoryBar() {
  const { categories } = useProducts();
  const [params, setParams] = useSearchParams();
  const active = params.get("category") || "All";
  const options = ["All", ...categories];

  const select = (category) => {
    const next = new URLSearchParams(params);
    if (category === "All") next.delete("category");
    else next.set("category", category);
    setParams(next, { replace: true });
  };

  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
      {options.map((category) => {
        const selected = category === active;
        return (
          <button
            key={category}
            type="button"
            onClick={() => select(category)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm leading-5 transition-colors duration-200 ease-out ${
              selected ? "bg-ink text-foam" : "bg-foam text-ink ring-1 ring-line hover:bg-sand"
            }`}
          >
            {category}
          </button>
        );
      })}
    </div>
  );
}
