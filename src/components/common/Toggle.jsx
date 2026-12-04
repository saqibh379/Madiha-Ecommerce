export default function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? "bg-moss" : "bg-line"}`}
    >
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-foam transition ${checked ? "left-6" : "left-1"}`} />
    </button>
  );
}
