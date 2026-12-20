export default function Input({ label, hint, error, id, className = "", ...props }) {
  const inputId = id || props.name;
  return (
    <label className={`block ${className}`} htmlFor={inputId}>
      {label ? <span className="mb-1.5 block text-sm font-medium leading-5">{label}</span> : null}
      <input id={inputId} className="field" {...props} />
      {error ? <span className="mt-1.5 block text-xs leading-4 text-clay">{error}</span> : null}
      {!error && hint ? <span className="mt-1.5 block text-xs leading-4 text-muted">{hint}</span> : null}
    </label>
  );
}

export function TextArea({ label, hint, error, id, className = "", ...props }) {
  const inputId = id || props.name;
  return (
    <label className={`block ${className}`} htmlFor={inputId}>
      {label ? <span className="mb-1.5 block text-sm font-medium leading-5">{label}</span> : null}
      <textarea id={inputId} className="field min-h-28 resize-y" {...props} />
      {error ? <span className="mt-1.5 block text-xs leading-4 text-clay">{error}</span> : null}
      {!error && hint ? <span className="mt-1.5 block text-xs leading-4 text-muted">{hint}</span> : null}
    </label>
  );
}

export function Select({ label, hint, error, id, children, className = "", ...props }) {
  const inputId = id || props.name;
  return (
    <label className={`block ${className}`} htmlFor={inputId}>
      {label ? <span className="mb-1.5 block text-sm font-medium leading-5">{label}</span> : null}
      <select id={inputId} className="field" {...props}>
        {children}
      </select>
      {error ? <span className="mt-1.5 block text-xs leading-4 text-clay">{error}</span> : null}
      {!error && hint ? <span className="mt-1.5 block text-xs leading-4 text-muted">{hint}</span> : null}
    </label>
  );
}
