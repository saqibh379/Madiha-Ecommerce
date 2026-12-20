import { safeProductImageUrl } from "./mediaUrl";

const ALLOWED_UPLOAD_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024;
const MAX_DIMENSION = 960;
const FALLBACK_DIMENSION = 640;
const MAX_OUTPUT_CHARS = 420000;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
    };

    img.onload = () => {
      cleanup();
      resolve(img);
    };
    img.onerror = () => {
      cleanup();
      reject(new Error("Could not read that image file."));
    };
    img.src = objectUrl;
  });
}

function fitDimensions(naturalWidth, naturalHeight, maxDimension) {
  const longest = Math.max(naturalWidth, naturalHeight);
  if (!longest || longest <= maxDimension) {
    return {
      width: Math.max(1, naturalWidth),
      height: Math.max(1, naturalHeight),
    };
  }
  const scale = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(naturalWidth * scale)),
    height: Math.max(1, Math.round(naturalHeight * scale)),
  };
}

function encodeCanvas(img, width, height, mimeType, quality) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not prepare that image for upload.");
  ctx.drawImage(img, 0, 0, width, height);

  const webp = canvas.toDataURL("image/webp", quality);
  if (webp.startsWith("data:image/webp;base64,")) return webp;

  const fallbackMime = mimeType === "image/png" ? "image/png" : "image/jpeg";
  return fallbackMime === "image/png" ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", quality);
}

export async function optimizeProductImageFile(file) {
  if (!file) throw new Error("Choose an image file to upload.");
  if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
    throw new Error("Choose a JPG, PNG, or WebP image.");
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error("Image must be 10 MB or smaller.");
  }

  const img = await loadImage(file);
  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  if (!naturalWidth || !naturalHeight) {
    throw new Error("Could not read that image file.");
  }

  const attempts = [
    { maxDim: MAX_DIMENSION, qualities: [0.84, 0.72, 0.58] },
    { maxDim: FALLBACK_DIMENSION, qualities: [0.72, 0.58] },
  ];

  let selectedDataUrl = "";
  let selectedDims = fitDimensions(naturalWidth, naturalHeight, MAX_DIMENSION);

  for (const pass of attempts) {
    const dims = fitDimensions(naturalWidth, naturalHeight, pass.maxDim);
    for (const quality of pass.qualities) {
      const candidate = encodeCanvas(img, dims.width, dims.height, file.type, quality);
      selectedDataUrl = candidate;
      selectedDims = dims;
      if (candidate.length <= MAX_OUTPUT_CHARS) {
        const verified = safeProductImageUrl(candidate);
        return {
          dataUrl: verified,
          width: dims.width,
          height: dims.height,
          bytes: Math.round((verified.length * 3) / 4),
        };
      }
    }
  }

  const verified = safeProductImageUrl(selectedDataUrl);
  return {
    dataUrl: verified,
    width: selectedDims.width,
    height: selectedDims.height,
    bytes: Math.round((verified.length * 3) / 4),
  };
}
