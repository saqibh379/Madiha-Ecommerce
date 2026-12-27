import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from "lucide-react";
import Button from "../../../components/common/Button";
import Input, { Select, TextArea } from "../../../components/common/Input";
import Modal from "../../../components/common/Modal";
import Toggle from "../../../components/common/Toggle";
import HeroMedia from "../../storefront/components/HeroMedia";
import { useHero } from "../../../context/HeroContext";
import { useProducts } from "../../../context/ProductContext";
import { useToast } from "../../../context/ToastContext";
import { appConfig } from "../../../config/appConfig";
import { HERO_INTERVALS, PRODUCT_INTERVALS } from "../../../utils/heroConfig";
import { safeMediaUrl } from "../../../utils/mediaUrl";

const heroLabels = { 3000: "3s", 5000: "5s", 7000: "7s", 10000: "10s" };
const productLabels = { 2500: "2.5s", 3500: "3.5s", 4000: "4s", 6000: "6s" };

const blankSlide = {
  id: "",
  isActive: true,
  order: 0,
  mediaType: "image",
  mediaUrl: "",
  posterUrl: "",
  eyebrow: "The spring edit",
  title: "",
  subtitle: "",
  primaryCtaLabel: "Browse the edit",
  primaryCtaTarget: "catalog",
  primaryCtaCategory: "Apparel",
  secondaryCtaLabel: "",
  secondaryCtaCategory: "",
  linkedProductId: "",
};

function previewUrl(value) {
  try {
    const url = safeMediaUrl(value);
    if (!url) return { ok: false, message: "Preview appears when the URL is valid." };
    return { ok: true, url };
  } catch (error) {
    return { ok: false, message: error.message };
  }
}

function SlideFields({ form, setForm, products, showActive = true, lockMediaType = false }) {
  const { categories } = useProducts();
  const preview = previewUrl(form.mediaUrl);
  const poster = previewUrl(form.posterUrl);
  return (
    <div className="grid gap-4">
      {!lockMediaType ? (
        <Select label="Media" name="mediaType" value={form.mediaType} onChange={(event) => setForm({ ...form, mediaType: event.target.value })}>
          <option value="image">Image</option>
          <option value="video">Video</option>
        </Select>
      ) : null}
      <Input label="Media URL" name="mediaUrl" value={form.mediaUrl} onChange={(event) => setForm({ ...form, mediaUrl: event.target.value })} hint="https image, mp4, webm, YouTube, or a / path." />
      {form.mediaType === "video" ? (
        <Input label="Poster URL" name="posterUrl" value={form.posterUrl} onChange={(event) => setForm({ ...form, posterUrl: event.target.value })} />
      ) : null}
      {preview.ok ? (
        <div className="aspect-[4/5] max-h-64 overflow-hidden rounded-2xl bg-sand">
          <HeroMedia mediaType={form.mediaType} mediaUrl={preview.url} posterUrl={poster.ok ? poster.url : ""} title={form.title} active showMute={form.mediaType === "video"} />
        </div>
      ) : (
        <p className="text-sm text-muted">
          {preview.message}
          {form.posterUrl && !poster.ok ? ` Poster: ${poster.message}` : ""}
        </p>
      )}
      <Input label="Eyebrow" name="eyebrow" value={form.eyebrow} onChange={(event) => setForm({ ...form, eyebrow: event.target.value })} />
      <Input label="Title" name="title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
      <TextArea label="Subtitle" name="subtitle" value={form.subtitle} onChange={(event) => setForm({ ...form, subtitle: event.target.value })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Primary button" name="primaryCtaLabel" value={form.primaryCtaLabel} onChange={(event) => setForm({ ...form, primaryCtaLabel: event.target.value })} />
        <Select label="Primary action" name="primaryCtaTarget" value={form.primaryCtaTarget} onChange={(event) => setForm({ ...form, primaryCtaTarget: event.target.value })}>
          <option value="catalog">Scroll to catalog</option>
          <option value="category">Filter a category</option>
          <option value="product">Open linked product</option>
        </Select>
      </div>
      {form.primaryCtaTarget === "category" ? (
        <Select label="Primary category" name="primaryCtaCategory" value={form.primaryCtaCategory} onChange={(event) => setForm({ ...form, primaryCtaCategory: event.target.value })}>
          {categories.map((category) => <option key={category}>{category}</option>)}
        </Select>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Secondary button" name="secondaryCtaLabel" value={form.secondaryCtaLabel} onChange={(event) => setForm({ ...form, secondaryCtaLabel: event.target.value })} />
        <Select label="Secondary category" name="secondaryCtaCategory" value={form.secondaryCtaCategory} onChange={(event) => setForm({ ...form, secondaryCtaCategory: event.target.value })}>
          <option value="">None</option>
          {categories.map((category) => <option key={category}>{category}</option>)}
        </Select>
      </div>
      <Select label="Link to product" name="linkedProductId" value={form.linkedProductId} onChange={(event) => setForm({ ...form, linkedProductId: event.target.value })}>
        <option value="">No product pill</option>
        {products.map((product) => <option key={product._id} value={product._id}>{product.name}</option>)}
      </Select>
      {showActive ? (
        <label className="flex h-11 items-center gap-2.5 text-sm">
          <input type="checkbox" className="size-4 accent-ink" checked={form.isActive !== false} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />
          Active on the shop
        </label>
      ) : null}
    </div>
  );
}

export default function AdminHero() {
  const { hero, saveHero, restoreHero } = useHero();
  const { products } = useProducts();
  const toast = useToast();
  const [draft, setDraft] = useState(hero);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => setDraft(hero), [hero]);

  const persist = async (next) => {
    setError("");
    setMessage("");
    try {
      const saved = await saveHero(next);
      setDraft(saved);
      setMessage("Hero saved. The shop updates straight away.");
      toast.success("Hero saved.");
      return saved;
    } catch (err) {
      const msg =
        err.message || "Could not save to live database — please check connection or sign in again.";
      setError(msg);
      toast.error(msg);
      return null;
    }
  };

  const slides = [...(draft.slides || [])].sort((a, b) => a.order - b.order);

  const move = (id, direction) => {
    const next = slides.slice();
    const index = next.findIndex((slide) => slide.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= next.length) return;
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    persist({ ...draft, slides: next.map((slide, order) => ({ ...slide, order })) });
  };

  const saveSlide = async (event) => {
    event.preventDefault();
    const id = editing.id || `slide_${crypto.randomUUID()}`;
    const slide = { ...editing, id, order: editing.id ? editing.order : slides.length };
    const nextSlides = editing.id ? slides.map((item) => (item.id === editing.id ? slide : item)) : [...slides, slide];
    const saved = await persist({ ...draft, slides: nextSlides });
    if (saved) setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Storefront</p>
          <h1 className="font-display text-4xl">Hero and sliders</h1>
          <p className="mt-2 max-w-xl text-sm text-muted">The opening film and the product row under it. Changes show on the shop as soon as they save.</p>
        </div>
        <Button variant="secondary" onClick={() => setConfirmReset(true)}>Reset to env defaults</Button>
      </div>
      {error ? <p className="text-sm text-clay">{error}</p> : null}
      {message ? <p className="text-sm text-moss">{message}</p> : null}

      <section className="space-y-4 rounded-3xl border border-line bg-foam p-5">
        <h2 className="font-display text-2xl">Hero mode</h2>
        <div className="flex flex-wrap gap-2">
          {[["slides", "Multi-slide carousel"], ["video", "Single hero video"]].map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => persist({ ...draft, mode })}
              className={`rounded-full px-4 py-2 text-sm leading-5 transition-colors duration-200 ${draft.mode === mode ? "bg-ink text-foam" : "bg-foam ring-1 ring-line"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex items-center gap-3">
            <Toggle label="Hero auto-slide" checked={draft.autoSlide !== false} onChange={(autoSlide) => persist({ ...draft, autoSlide })} />
            <span className="text-sm">{draft.autoSlide !== false ? "Auto-slide active" : "Auto-slide inactive"}</span>
          </div>
          <div className="w-full sm:w-44">
            <label htmlFor="hero-interval" className="mb-1.5 block text-sm font-medium leading-5">Interval</label>
            <select id="hero-interval" className="field" value={String(draft.slideIntervalMs)} onChange={(event) => persist({ ...draft, slideIntervalMs: Number(event.target.value) })}>
              {HERO_INTERVALS.map((ms) => <option key={ms} value={ms}>{heroLabels[ms]}</option>)}
            </select>
          </div>
        </div>
      </section>

      {draft.mode === "video" ? (
        <section className="space-y-4 rounded-3xl border border-line bg-foam p-5">
          <h2 className="font-display text-2xl">Single hero film</h2>
          <SlideFields
            form={{ ...blankSlide, ...draft.video, mediaType: "video", isActive: true }}
            setForm={(video) => setDraft({ ...draft, video })}
            products={products}
            showActive={false}
            lockMediaType
          />
          <Button onClick={() => persist(draft)}>Save film</Button>
        </section>
      ) : (
        <section className="space-y-4 rounded-3xl border border-line bg-foam p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl">Slides</h2>
            <Button onClick={() => setEditing({ ...blankSlide, order: slides.length })}>
              <Plus size={16} />
              Add slide
            </Button>
          </div>
          {slides.length === 0 ? <p className="text-sm text-muted">No slides yet. The shop keeps the last safe hero until you add one.</p> : null}
          <ul className="space-y-3">
            {slides.map((slide, index) => (
              <li key={slide.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line p-3">
                <div className="h-16 w-12 overflow-hidden rounded-xl bg-sand">
                  <HeroMedia mediaType={slide.mediaType} mediaUrl={slide.mediaUrl} posterUrl={slide.posterUrl} title="" active={false} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium leading-5">{slide.title || "Untitled slide"}</p>
                  <p className="text-xs leading-4 text-muted">{slide.mediaType} · {slide.isActive ? "Active" : "Inactive"}</p>
                </div>
                <Toggle label={`${slide.isActive ? "Deactivate" : "Activate"} ${slide.title || "slide"}`} checked={slide.isActive} onChange={(isActive) => persist({ ...draft, slides: slides.map((item) => item.id === slide.id ? { ...item, isActive } : item) })} />
                <button type="button" className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand disabled:opacity-40" aria-label="Move slide up" disabled={index === 0} onClick={() => move(slide.id, -1)}><ChevronUp size={16} /></button>
                <button type="button" className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand disabled:opacity-40" aria-label="Move slide down" disabled={index === slides.length - 1} onClick={() => move(slide.id, 1)}><ChevronDown size={16} /></button>
                <button type="button" className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand" aria-label="Edit slide" onClick={() => setEditing(slide)}><Pencil size={16} /></button>
                <button type="button" className="grid h-9 w-9 place-items-center rounded-full text-clay hover:bg-sand" aria-label="Delete slide" onClick={() => setPendingDelete(slide)}><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-4 rounded-3xl border border-line bg-foam p-5">
        <h2 className="font-display text-2xl">Product row auto-slider</h2>
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex items-center gap-3">
            <Toggle
              label="Product auto-slide"
              checked={draft.productSlider?.autoSlide !== false}
              onChange={(autoSlide) => persist({ ...draft, productSlider: { ...draft.productSlider, autoSlide } })}
            />
            <span className="text-sm">{draft.productSlider?.autoSlide !== false ? "Auto-slide active" : "Auto-slide inactive"}</span>
          </div>
          <div className="w-full sm:w-44">
            <label htmlFor="product-interval" className="mb-1.5 block text-sm font-medium leading-5">Speed</label>
            <select
              id="product-interval"
              className="field"
              value={String(draft.productSlider?.intervalMs || "")}
              onChange={(event) => persist({ ...draft, productSlider: { ...draft.productSlider, intervalMs: Number(event.target.value) } })}
            >
              {PRODUCT_INTERVALS.map((ms) => <option key={ms} value={ms}>{productLabels[ms]}</option>)}
            </select>
          </div>
          <div className="w-full sm:w-64">
            <label htmlFor="product-source" className="mb-1.5 block text-sm font-medium leading-5">Product source</label>
            <select
              id="product-source"
              className="field"
              value={draft.productSlider?.source || "featured"}
              onChange={(event) => persist({ ...draft, productSlider: { ...draft.productSlider, source: event.target.value } })}
            >
              <option value="featured">Featured products only</option>
              <option value="all">All active products</option>
            </select>
          </div>
        </div>
      </section>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? "Edit slide" : "New slide"} size="lg">
        {editing ? (
          <form onSubmit={saveSlide} className="space-y-4">
            {error ? <p className="text-sm text-clay">{error}</p> : null}
            <SlideFields form={editing} setForm={setEditing} products={products} />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit">Save slide</Button>
            </div>
          </form>
        ) : null}
      </Modal>

      <Modal open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)} title="Remove this slide?">
        <p className="text-sm text-muted">{pendingDelete?.title || "This slide"} leaves the hero on this device.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setPendingDelete(null)}>Keep it</Button>
          <Button variant="danger" onClick={() => {
            persist({ ...draft, slides: slides.filter((slide) => slide.id !== pendingDelete.id) });
            setPendingDelete(null);
          }}>Remove</Button>
        </div>
      </Modal>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset hero to env defaults?">
        <p className="text-sm text-muted">Slides, the film, and the product-row timer return to the values seeded from the environment file.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmReset(false)}>Cancel</Button>
          <Button onClick={async () => {
            setConfirmReset(false);
            setError("");
            try {
              await restoreHero();
              setMessage("Hero reset to the environment defaults.");
            } catch (err) {
              setError(err.message || "Could not reset the hero.");
            }
          }}>Reset</Button>
        </div>
      </Modal>
    </div>
  );
}
