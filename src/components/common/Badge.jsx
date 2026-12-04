const tones = {
  neutral: "bg-sand text-ink",
  moss: "bg-moss text-foam",
  clay: "bg-clay text-white",
  warning: "bg-[#f3e1c2] text-[#7a4b12]",
  line: "border border-line bg-foam text-muted",
};

export default function Badge({ tone = "neutral", children, className = "" }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium tracking-wide uppercase ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}
