const variants = {
  primary: "bg-ink text-foam hover:bg-moss-deep",
  secondary: "border border-line bg-foam text-ink hover:bg-sand",
  ghost: "bg-transparent text-ink hover:bg-sand",
  danger: "bg-clay text-white hover:bg-clay-deep",
};

const sizes = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-4 text-sm",
  lg: "h-12 px-5 text-base",
};

export default function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
