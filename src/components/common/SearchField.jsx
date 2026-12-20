import { Search } from "lucide-react";

export default function SearchField({
  value,
  onChange,
  placeholder,
  ariaLabel,
  name,
  type = "search",
}) {
  return (
    <label className="search-shell flex h-11 w-full items-center gap-2.5 rounded-[0.9rem] border border-line bg-foam px-3.5">
      <Search size={16} className="pointer-events-none shrink-0 text-muted" aria-hidden="true" />
      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-label={ariaLabel}
        autoComplete="off"
        className="min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 text-[0.95rem] leading-5 text-ink outline-none placeholder:text-muted"
      />
    </label>
  );
}
