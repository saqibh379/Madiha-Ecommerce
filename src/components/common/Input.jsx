export default function Input({ label, hint, error, id, className = "", ...props }) {
  const inputId = id || props.name;
  return (
    <label className={`block space-y-1.5 ${className}`} htmlFor={inputId}>
      {label ? <span className="text-sm font-medium">{label}</span> : null}
      <input id={inputId} className="field" {...props} />
      {error ? <span className="block text-xs text-clay">{error}</span> : null}
      {!error && hint ? <span className="block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export function TextArea({ label, hint, error, id, className = "", ...props }) {
  const inputId = id || props.name;
  return (
    <label className={`block space-y-1.5 ${className}`} htmlFor={inputId}>
      {label ? <span className="text-sm font-medium">{label}</span> : null}
      <textarea id={inputId} className="field min-h-28 resize-y" {...props} />
      {error ? <span className="block text-xs text-clay">{error}</span> : null}
      {!error && hint ? <span className="block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export function Select({ label, hint, error, id, children, className = "", ...props }) {
  const inputId = id || props.name;
  return (
    <label className={`block space-y-1.5 ${className}`} htmlFor={inputId}>
      {label ? <span className="text-sm font-medium">{label}</span> : null}
      <select id={inputId} className="field" {...props}>
        {children}
      </select>
      {error ? <span className="block text-xs text-clay">{error}</span> : null}
      {!error && hint ? <span className="block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}
