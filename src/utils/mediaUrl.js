const MAX_URL_LENGTH = 2000;
const MAX_PRODUCT_DATA_URL_LENGTH = 450000;
const ALLOWED_DATA_IMAGE_PREFIXES = [
  "data:image/jpeg;base64,",
  "data:image/png;base64,",
  "data:image/webp;base64,",
];
const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
]);

function isBase64Payload(payload) {
  if (typeof payload !== "string" || payload.length < 16) return false;
  for (let index = 0; index < payload.length; index += 1) {
    const code = payload.charCodeAt(index);
    const upper = code >= 65 && code <= 90;
    const lower = code >= 97 && code <= 122;
    const digit = code >= 48 && code <= 57;
    const extra = code === 43 || code === 47 || code === 61;
    if (!upper && !lower && !digit && !extra) return false;
  }
  return true;
}

function isYoutubeId(id) {
  if (typeof id !== "string" || id.length !== 11) return false;
  for (let index = 0; index < id.length; index += 1) {
    const code = id.charCodeAt(index);
    const digit = code >= 48 && code <= 57;
    const upper = code >= 65 && code <= 90;
    const lower = code >= 97 && code <= 122;
    if (!digit && !upper && !lower && id[index] !== "_" && id[index] !== "-") return false;
  }
  return true;
}

export function safeMediaUrl(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (raw.length > MAX_URL_LENGTH) {
    throw new Error("That media URL is too long.");
  }

  if (raw.startsWith("/") && !raw.startsWith("//")) {
    const probe = raw.slice(0, 48).toLowerCase();
    if (
      raw.includes("\\") ||
      raw.includes(" ") ||
      raw.includes("\n") ||
      raw.includes("\t") ||
      probe.includes("javascript:") ||
      probe.includes("data:")
    ) {
      throw new Error("That media URL is not allowed.");
    }
    return raw;
  }

  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Enter an https URL or a path that starts with /.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https media URLs are allowed.");
  }
  if (url.username || url.password) {
    throw new Error("Media URLs cannot include a username or password.");
  }
  return url.href;
}

export function safeProductImageUrl(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";

  if (raw.slice(0, 5).toLowerCase() === "data:") {
    if (raw.length > MAX_PRODUCT_DATA_URL_LENGTH) {
      throw new Error("That uploaded image is too large. Choose a smaller photo or use an image link.");
    }
    const lowerHead = raw.slice(0, 32).toLowerCase();
    const matchedPrefix = ALLOWED_DATA_IMAGE_PREFIXES.find((prefix) => lowerHead.startsWith(prefix));
    if (!matchedPrefix) {
      throw new Error("Only JPG, PNG, and WebP uploaded images are allowed.");
    }
    const payload = raw.slice(matchedPrefix.length);
    if (!isBase64Payload(payload)) {
      throw new Error("That uploaded image data is not valid.");
    }
    return `${matchedPrefix}${payload}`;
  }

  return safeMediaUrl(raw);
}

export function safeProductImageUrlLenient(value) {
  try {
    return safeProductImageUrl(value);
  } catch {
    return "";
  }
}

export function youtubeVideoId(value) {
  let href = "";
  try {
    href = safeMediaUrl(value);
  } catch {
    return "";
  }
  if (!href || href.startsWith("/")) return "";

  const url = new URL(href);
  const host = url.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) return "";

  const parts = url.pathname.split("/").filter(Boolean);
  let id = "";
  if (host === "youtu.be") id = parts[0] || "";
  else if (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") id = parts[1] || "";
  else id = url.searchParams.get("v") || "";

  return isYoutubeId(id) ? id : "";
}

export function youtubeEmbedUrl(id, { muted = true } = {}) {
  if (!isYoutubeId(id)) return "";
  const params = new URLSearchParams({
    autoplay: "1",
    mute: muted ? "1" : "0",
    loop: "1",
    playlist: id,
    controls: "0",
    rel: "0",
    playsinline: "1",
  });
  return `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`;
}
