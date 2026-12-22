import { appConfig } from "../config/appConfig";
import { apiClient } from "./apiClient";
import { seedProducts } from "./seedData";
import { sanitizeStored } from "../utils/security";
import { safeProductImageUrl, safeProductImageUrlLenient } from "../utils/mediaUrl";

const wait = (ms = 160) => new Promise((resolve) => setTimeout(resolve, ms));

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

const seedById = new Map(seedProducts.map((item) => [item._id, item]));

export function normalizeProduct(item, { fillBadgeFromSeed = false } = {}) {
  const source = sanitizeStored(item);
  const record = source && typeof source === "object" && !Array.isArray(source) ? source : {};
  const seed = seedById.get(record._id);
  const isFeatured = Boolean(record.isFeatured ?? record.featured);
  const offerBadge =
    record.offerBadge == null && fillBadgeFromSeed ? seed?.offerBadge || "" : String(record.offerBadge || "");
  const images = Array.isArray(record.images)
    ? record.images.map((entry) => safeProductImageUrlLenient(entry)).filter(Boolean)
    : [];
  const imageFit = record.imageFit === "contain" ? "contain" : "cover";
  return {
    ...record,
    images,
    imageFit,
    isFeatured,
    featured: isFeatured,
    offerBadge,
  };
}

function readAll() {
  const raw = localStorage.getItem(appConfig.storageKeys.products);
  if (!raw) {
    const initial = appConfig.seedDefaultProducts ? clone(seedProducts) : [];
    localStorage.setItem(appConfig.storageKeys.products, JSON.stringify(initial));
    return initial;
  }
  try {
    const parsed = sanitizeStored(JSON.parse(raw));
    const list = Array.isArray(parsed) ? parsed : clone(seedProducts);
    return list.map((item) => normalizeProduct(item, { fillBadgeFromSeed: true }));
  } catch {
    return clone(seedProducts);
  }
}

function writeAll(products) {
  try {
    localStorage.setItem(appConfig.storageKeys.products, JSON.stringify(products));
  } catch {
    throw new Error("Browser storage is full. Use an image link or remove older uploaded photos.");
  }
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function uniqueSlug(name, products, currentId) {
  const base = slugify(name) || "piece";
  let slug = base;
  let n = 2;
  while (products.some((item) => item.slug === slug && item._id !== currentId)) {
    slug = `${base}-${n}`;
    n += 1;
  }
  return slug;
}

const CATEGORY_PATTERN = /^[A-Za-z0-9 &/'-]+$/;

function assertCategory(rawCategory) {
  const category = String(rawCategory || "").trim();
  if (category.length < 2 || category.length > 40 || !CATEGORY_PATTERN.test(category)) {
    throw new Error("Choose or enter a valid category (2–40 characters).");
  }
  return category;
}

function assertImages(input) {
  const source = Array.isArray(input.images)
    ? input.images
    : input.image
      ? [input.image]
      : [];
  const validated = [];
  for (const entry of source.slice(0, 6)) {
    const clean = safeProductImageUrl(entry);
    if (clean) validated.push(clean);
  }
  return validated;
}

function assertProduct(input) {
  const name = String(input.name || "").trim();
  const category = assertCategory(input.category);
  const price = Number(input.price);
  const stock = Number(input.stock);
  const description = String(input.description || "").trim();
  const images = assertImages(input);
  const imageFit = input.imageFit === "contain" ? "contain" : "cover";

  if (name.length < 2) throw new Error("Give the piece a name.");
  if (!Number.isFinite(price) || price < 0) throw new Error("Price must be zero or more.");
  if (!Number.isInteger(stock) || stock < 0) throw new Error("Stock must be a whole number.");
  if (description.length < 8) throw new Error("Add a short description.");

  const compareRaw = input.compareAtPrice;
  const compareAtPrice =
    compareRaw === null || compareRaw === undefined || compareRaw === ""
      ? null
      : Number(compareRaw);
  if (compareAtPrice !== null && (!Number.isFinite(compareAtPrice) || compareAtPrice < 0)) {
    throw new Error("Compare-at price must be a number.");
  }

  return {
    name,
    category,
    price,
    stock,
    description,
    compareAtPrice,
    sku: String(input.sku || "").trim(),
    images,
    imageFit,
    isFeatured: Boolean(input.isFeatured ?? input.featured),
    featured: Boolean(input.isFeatured ?? input.featured),
    offerBadge: String(input.offerBadge || "").trim().slice(0, 32),
    active: input.active !== false,
  };
}

export async function getProducts() {
  if (appConfig.useRemoteApi) {
    const data = await apiClient.get("/api/products");
    const list = Array.isArray(data) ? data : data.products || [];
    return list.map((item) => normalizeProduct(item));
  }
  await wait();
  return readAll();
}

export async function getById(id) {
  if (appConfig.useRemoteApi) return normalizeProduct(await apiClient.get(`/api/products/${id}`));
  await wait(80);
  const product = readAll().find((item) => item._id === id);
  if (!product) {
    const error = new Error("This piece is no longer in the catalog.");
    error.status = 404;
    throw error;
  }
  return product;
}

export async function create(input) {
  const next = assertProduct(input);
  if (appConfig.useRemoteApi) return apiClient.post("/api/products", next);
  await wait();
  const products = readAll();
  const now = new Date().toISOString();
  const product = {
    _id: `prd_${crypto.randomUUID()}`,
    ...next,
    slug: uniqueSlug(next.name, products),
    sku: next.sku || `MAD-${Date.now().toString().slice(-6)}`,
    createdAt: now,
    updatedAt: now,
  };
  products.unshift(product);
  writeAll(products);
  return product;
}

export async function update(id, input) {
  const next = assertProduct(input);
  if (appConfig.useRemoteApi) return apiClient.put(`/api/products/${id}`, next);
  await wait();
  const products = readAll();
  const index = products.findIndex((item) => item._id === id);
  if (index === -1) throw new Error("This piece is no longer in the catalog.");
  const product = {
    ...products[index],
    ...next,
    slug: uniqueSlug(next.name, products, id),
    updatedAt: new Date().toISOString(),
  };
  products[index] = product;
  writeAll(products);
  return product;
}

export async function remove(id) {
  if (appConfig.useRemoteApi) return apiClient.delete(`/api/products/${id}`);
  await wait();
  const products = readAll();
  const next = products.filter((item) => item._id !== id);
  if (next.length === products.length) throw new Error("This piece is no longer in the catalog.");
  writeAll(next);
  return { ok: true };
}

export async function updateStockAndPrice(id, { stock, price }) {
  const nextStock = Number(stock);
  const nextPrice = Number(price);
  if (!Number.isInteger(nextStock) || nextStock < 0) {
    throw new Error("Stock must be a whole number.");
  }
  if (!Number.isFinite(nextPrice) || nextPrice < 0) {
    throw new Error("Price must be zero or more.");
  }
  if (appConfig.useRemoteApi) {
    return apiClient.patch(`/api/products/${id}/stock`, { stock: nextStock, price: nextPrice });
  }
  await wait(80);
  const products = readAll();
  const index = products.findIndex((item) => item._id === id);
  if (index === -1) throw new Error("This piece is no longer in the catalog.");
  products[index] = {
    ...products[index],
    stock: nextStock,
    price: nextPrice,
    updatedAt: new Date().toISOString(),
  };
  writeAll(products);
  return normalizeProduct(products[index], { fillBadgeFromSeed: true });
}

export async function patchStatus(id, patch) {
  const clean = {};
  if (typeof patch.active === "boolean") clean.active = patch.active;
  if (typeof patch.isFeatured === "boolean") {
    clean.isFeatured = patch.isFeatured;
    clean.featured = patch.isFeatured;
  }
  if (patch.stock !== undefined) {
    const nextStock = Number(patch.stock);
    if (!Number.isInteger(nextStock) || nextStock < 0) {
      throw new Error("Stock must be a whole number.");
    }
    clean.stock = nextStock;
  }
  if (appConfig.useRemoteApi) {
    const saved = await apiClient.patch(`/api/products/${id}/status`, clean);
    return normalizeProduct(saved);
  }
  await wait(80);
  const products = readAll();
  const index = products.findIndex((item) => item._id === id);
  if (index === -1) throw new Error("This piece is no longer in the catalog.");
  products[index] = {
    ...products[index],
    ...clean,
    updatedAt: new Date().toISOString(),
  };
  writeAll(products);
  return normalizeProduct(products[index], { fillBadgeFromSeed: true });
}

export async function toggleFeatured(id, isFeatured) {
  const nextValue = Boolean(isFeatured);
  if (appConfig.useRemoteApi) {
    const saved = await apiClient.patch(`/api/products/${id}/featured`, { isFeatured: nextValue });
    return normalizeProduct(saved);
  }
  await wait(80);
  const products = readAll();
  const index = products.findIndex((item) => item._id === id);
  if (index === -1) throw new Error("This piece is no longer in the catalog.");
  products[index] = {
    ...products[index],
    isFeatured: nextValue,
    featured: nextValue,
    updatedAt: new Date().toISOString(),
  };
  writeAll(products);
  return products[index];
}

export async function resetToSeed() {
  if (appConfig.useRemoteApi) {
    const data = await apiClient.post("/api/products/reset", {});
    const list = Array.isArray(data) ? data : data.products || [];
    return list.map((item) => normalizeProduct(item));
  }
  await wait();
  writeAll(clone(seedProducts));
  return readAll();
}
