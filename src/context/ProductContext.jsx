import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { appConfig } from "../config/appConfig";
import * as productService from "../services/productService";
import { sanitizeStored } from "../utils/security";

const ProductContext = createContext(null);
const CATEGORY_PATTERN = /^[A-Za-z0-9 &/'-]+$/;

function readCustomCategories() {
  try {
    const parsed = sanitizeStored(
      JSON.parse(localStorage.getItem(appConfig.storageKeys.customCategories) || "[]"),
    );
    return Array.isArray(parsed)
      ? parsed.map((item) => String(item || "").trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

export function ProductProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [customCategories, setCustomCategories] = useState(readCustomCategories);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await productService.getProducts();
      setProducts(data);
    } catch (err) {
      setError(err.message || "The catalog could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  const lastSyncRef = useRef(0);

  useEffect(() => {
    refresh();
    lastSyncRef.current = Date.now();
  }, [refresh]);

  useEffect(() => {
    if (!appConfig.useRemoteApi) return undefined;
    const syncSilently = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      const now = Date.now();
      if (now - lastSyncRef.current < 4000) return;
      lastSyncRef.current = now;
      productService.getProducts().then((data) => {
        if (Array.isArray(data)) setProducts(data);
      }).catch(() => {});
    };
    document.addEventListener("visibilitychange", syncSilently);
    window.addEventListener("focus", syncSilently);
    return () => {
      document.removeEventListener("visibilitychange", syncSilently);
      window.removeEventListener("focus", syncSilently);
    };
  }, []);

  const createProduct = useCallback(async (input) => {
    const created = await productService.create(input);
    setProducts((current) => [created, ...current.filter((item) => item._id !== created._id)]);
    return created;
  }, []);

  const updateProduct = useCallback(async (id, input) => {
    const saved = await productService.update(id, input);
    setProducts((current) => current.map((item) => (item._id === id ? saved : item)));
    return saved;
  }, []);

  const deleteProduct = useCallback(async (id) => {
    await productService.remove(id);
    setProducts((current) => current.filter((item) => item._id !== id));
  }, []);

  const updateStockAndPrice = useCallback(async (id, patch) => {
    const saved = await productService.updateStockAndPrice(id, patch);
    setProducts((current) => current.map((item) => (item._id === id ? saved : item)));
    return saved;
  }, []);

  const toggleFeatured = useCallback(async (id, isFeatured) => {
    const saved = await productService.toggleFeatured(id, isFeatured);
    setProducts((current) => current.map((item) => (item._id === id ? saved : item)));
    return saved;
  }, []);

  const patchProductStatus = useCallback(async (id, patch) => {
    const saved = await productService.patchStatus(id, patch);
    setProducts((current) => current.map((item) => (item._id === id ? saved : item)));
    return saved;
  }, []);

  const duplicateProduct = useCallback(async (product) => {
    const copy = await productService.create({
      name: `${product.name} (Copy)`,
      category: product.category,
      price: product.price,
      compareAtPrice: product.compareAtPrice,
      stock: product.stock,
      sku: "",
      description: product.description,
      images: product.images || [],
      imageFit: product.imageFit || "cover",
      isFeatured: false,
      featured: false,
      offerBadge: product.offerBadge || "",
      active: false,
    });
    setProducts((current) => [copy, ...current.filter((item) => item._id !== copy._id)]);
    return copy;
  }, []);

  const addCategory = useCallback((rawName) => {
    const name = String(rawName || "").trim();
    if (name.length < 2 || name.length > 40 || !CATEGORY_PATTERN.test(name)) {
      throw new Error("Enter a category name (2–40 letters or numbers).");
    }
    setCustomCategories((current) => {
      if (
        appConfig.categories.some((item) => item.toLowerCase() === name.toLowerCase()) ||
        current.some((item) => item.toLowerCase() === name.toLowerCase())
      ) {
        return current;
      }
      const next = [...current, name];
      try {
        localStorage.setItem(appConfig.storageKeys.customCategories, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
    return name;
  }, []);

  const categories = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const entry of [
      ...appConfig.categories,
      ...customCategories,
      ...products.map((item) => item.category),
    ]) {
      const clean = String(entry || "").trim();
      const key = clean.toLowerCase();
      if (!clean || seen.has(key)) continue;
      seen.add(key);
      list.push(clean);
    }
    return list;
  }, [customCategories, products]);

  const restoreSamples = useCallback(async () => {
    const data = await productService.resetToSeed();
    setProducts(data);
    return data;
  }, []);

  const value = useMemo(
    () => ({
      products,
      categories,
      loading,
      error,
      refresh,
      createProduct,
      updateProduct,
      deleteProduct,
      updateStockAndPrice,
      toggleFeatured,
      patchProductStatus,
      duplicateProduct,
      addCategory,
      restoreSamples,
    }),
    [
      products,
      categories,
      loading,
      error,
      refresh,
      createProduct,
      updateProduct,
      deleteProduct,
      updateStockAndPrice,
      toggleFeatured,
      patchProductStatus,
      duplicateProduct,
      addCategory,
      restoreSamples,
    ],
  );

  return <ProductContext.Provider value={value}>{children}</ProductContext.Provider>;
}

export function useProducts() {
  const context = useContext(ProductContext);
  if (!context) throw new Error("useProducts must be used within ProductProvider");
  return context;
}
