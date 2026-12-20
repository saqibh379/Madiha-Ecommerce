const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_COMPARE_LIMIT = 256;

export function secretsMatch(left, right) {
  const a = String(left ?? "");
  const b = String(right ?? "");
  let mismatch = a.length === b.length ? 0 : 1;
  if (a.length > SECRET_COMPARE_LIMIT || b.length > SECRET_COMPARE_LIMIT) mismatch |= 1;

  for (let index = 0; index < SECRET_COMPARE_LIMIT; index += 1) {
    const aCode = index < a.length ? a.charCodeAt(index) : 0;
    const bCode = index < b.length ? b.charCodeAt(index) : 0;
    mismatch |= aCode ^ bCode;
  }

  return mismatch === 0;
}

export function sanitizeStored(value) {
  if (Array.isArray(value)) return value.map((entry) => sanitizeStored(entry));
  if (!value || typeof value !== "object") return value;

  const clean = Object.create(null);
  for (const key of Object.keys(value)) {
    if (BLOCKED_KEYS.has(key)) continue;
    clean[key] = sanitizeStored(value[key]);
  }
  return clean;
}
