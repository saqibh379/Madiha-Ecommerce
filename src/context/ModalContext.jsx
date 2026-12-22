import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as modalService from "../services/modalService";

const ModalContext = createContext(null);

export function ModalProvider({ children }) {
  const [modals, setModals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await modalService.getModals();
      setModals(list);
      return list;
    } catch (err) {
      setError(err.message || "Could not load custom modals.");
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const createModal = useCallback(async (input) => {
    const res = await modalService.createModal(input);
    const list = await modalService.getModals();
    setModals(list);
    return res;
  }, []);

  const updateModal = useCallback(async (id, input) => {
    const res = await modalService.updateModal(id, input);
    const list = await modalService.getModals();
    setModals(list);
    return res;
  }, []);

  const toggleModalActive = useCallback(async (id, isActive) => {
    const res = await modalService.setModalActive(id, isActive);
    const list = await modalService.getModals();
    setModals(list);
    return res;
  }, []);

  const duplicateModal = useCallback(async (modal) => {
    const res = await modalService.createModal({
      internalName: `${modal.internalName} (Copy)`,
      eyebrow: modal.eyebrow,
      headline: modal.headline,
      body: modal.body,
      image: modal.image,
      ctaLabel: modal.ctaLabel,
      ctaTarget: modal.ctaTarget,
      ctaCategory: modal.ctaCategory,
      ctaProductId: modal.ctaProductId,
      promoCode: modal.promoCode,
      delayMs: modal.delayMs,
      isActive: false,
    });
    const list = await modalService.getModals();
    setModals(list);
    return res;
  }, []);

  const deleteModal = useCallback(async (id) => {
    await modalService.deleteModal(id);
    setModals((current) => current.filter((item) => item._id !== id));
  }, []);

  const activeModal = useMemo(
    () => modals.find((item) => item.isActive === true) || null,
    [modals],
  );

  const value = useMemo(
    () => ({
      modals,
      activeModal,
      loading,
      error,
      refresh,
      createModal,
      updateModal,
      toggleModalActive,
      duplicateModal,
      deleteModal,
    }),
    [
      modals,
      activeModal,
      loading,
      error,
      refresh,
      createModal,
      updateModal,
      toggleModalActive,
      duplicateModal,
      deleteModal,
    ],
  );

  return <ModalContext.Provider value={value}>{children}</ModalContext.Provider>;
}

export function useModals() {
  const context = useContext(ModalContext);
  if (!context) throw new Error("useModals must be used within ModalProvider");
  return context;
}
