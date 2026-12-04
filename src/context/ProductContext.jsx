import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { appConfig } from "../config/appConfig";
import * as productService from "../services/productService";

const ProductContext = createContext(null);

export function ProductProvider({ children }) {
  const [products, setProducts] = useState([]);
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

  useEffect(() => {
    refresh();
  }, [refresh]);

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

  const restoreSamples = useCallback(async () => {
    const data = await productService.resetToSeed();
    setProducts(data);
    return data;
  }, []);

  const value = useMemo(
    () => ({
      products,
      categories: appConfig.categories,
      loading,
      error,
      refresh,
      createProduct,
      updateProduct,
      deleteProduct,
      updateStockAndPrice,
      toggleFeatured,
      restoreSamples,
    }),
    [
      products,
      loading,
      error,
      refresh,
      createProduct,
      updateProduct,
      deleteProduct,
      updateStockAndPrice,
      toggleFeatured,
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
