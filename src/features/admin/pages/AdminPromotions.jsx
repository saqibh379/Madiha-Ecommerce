import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import Input, { Select, TextArea } from "../../../components/common/Input";
import Button from "../../../components/common/Button";
import Toggle from "../../../components/common/Toggle";
import PushBroadcastCard from "../components/PushBroadcastCard";
import { AnnouncementStrip } from "../../storefront/components/AnnouncementBar";
import { PromoOfferDialog } from "../../storefront/components/PromoOfferModal";
import { usePromotions } from "../../../context/PromotionContext";
import { useProducts } from "../../../context/ProductContext";
import { appConfig } from "../../../config/appConfig";
import { TONES, CTA_TARGETS, FREQUENCIES } from "../../../services/promotionService";

const toneLabel = { dark: "Dark", brand: "Brand", sale: "Sale", info: "Info" };
const targetLabel = { catalog: "Catalog", category: "Category", product: "A product", featured: "Featured collection" };

export default function AdminPromotions() {
  const { promotions, savePromotions } = usePromotions();
  const { products } = useProducts();
  const [form, setForm] = useState(promotions);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState(false);
  const [draftOffer, setDraftOffer] = useState(null);

  const loadOfferIntoPush = (offer) => {
    setDraftOffer({ ...offer, stamp: Date.now() });
    document.getElementById("push-broadcast")?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => setForm(promotions), [promotions]);

  const setBar = (key, value) => setForm((current) => ({ ...current, announcementBar: { ...current.announcementBar, [key]: value } }));
  const setModal = (key, value) => setForm((current) => ({ ...current, promoModal: { ...current.promoModal, [key]: value } }));

  const persist = async (next) => {
    setPending(true);
    setError("");
    setMessage("");
    try {
      const saved = await savePromotions(next);
      setForm(saved);
      setMessage("Promotions saved. The shop updates straight away.");
    } catch (err) {
      setForm(promotions);
      setError(err.message || "Could not save promotions.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.16em] text-muted">Promotions</p>
        <h1 className="font-display text-4xl">Offers</h1>
        <p className="mt-2 max-w-xl text-sm text-muted">The alert bar, popup, and featured spotlight all live here. Switches apply as soon as you save.</p>
      </div>
      {error ? <p className="text-sm text-clay">{error}</p> : null}
      {message ? <p className="text-sm text-moss">{message}</p> : null}

      <section className="space-y-4 rounded-3xl border border-line bg-foam p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Announcement bar</h2>
          <div className="flex items-center gap-3 text-sm">
            <span>{form.announcementBar.isActive ? "Active" : "Inactive"}</span>
            <Toggle
              label="Announcement active"
              checked={form.announcementBar.isActive}
              onChange={(isActive) => {
                const next = { ...form, announcementBar: { ...form.announcementBar, isActive } };
                setForm(next);
                persist(next);
              }}
            />
          </div>
        </div>
        <AnnouncementStrip bar={form.announcementBar} onCta={() => {}} />
        <Input label="Message" name="barMessage" value={form.announcementBar.message} onChange={(event) => setBar("message", event.target.value)} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Button label" name="barCta" value={form.announcementBar.ctaLabel} onChange={(event) => setBar("ctaLabel", event.target.value)} />
          <Select label="Button action" name="barTarget" value={form.announcementBar.ctaTarget} onChange={(event) => setBar("ctaTarget", event.target.value)}>
            {CTA_TARGETS.filter((item) => item !== "product" && item !== "featured").map((item) => (
              <option key={item} value={item}>{targetLabel[item]}</option>
            ))}
          </Select>
          <Select label="Tone" name="tone" value={form.announcementBar.tone} onChange={(event) => setBar("tone", event.target.value)}>
            {TONES.map((tone) => (
              <option key={tone} value={tone}>{toneLabel[tone]}</option>
            ))}
          </Select>
        </div>
        {form.announcementBar.ctaTarget === "category" ? (
          <Select label="Category" name="barCategory" value={form.announcementBar.ctaCategory} onChange={(event) => setBar("ctaCategory", event.target.value)}>
            {appConfig.categories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </Select>
        ) : null}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() =>
            loadOfferIntoPush({
              title: `${appConfig.appName} Offer`,
              body: form.announcementBar.message || "Check out our latest offer.",
              image: "",
              targetType: form.announcementBar.ctaTarget === "category" ? "category" : "catalog",
              targetCategory: form.announcementBar.ctaCategory || appConfig.categories[0],
            })
          }
        >
          <Bell size={14} />
          Push this offer
        </Button>
      </section>

      <section className="space-y-4 rounded-3xl border border-line bg-foam p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Offer popup</h2>
          <div className="flex items-center gap-3 text-sm">
            <span>{form.promoModal.isActive ? "Active" : "Inactive"}</span>
            <Toggle
              label="Popup active"
              checked={form.promoModal.isActive}
              onChange={(isActive) => {
                const next = { ...form, promoModal: { ...form.promoModal, isActive } };
                setForm(next);
                persist(next);
              }}
            />
          </div>
        </div>
        <Input label="Eyebrow" name="eyebrow" value={form.promoModal.eyebrow} onChange={(event) => setModal("eyebrow", event.target.value)} />
        <Input label="Headline" name="headline" value={form.promoModal.headline} onChange={(event) => setModal("headline", event.target.value)} />
        <TextArea label="Description" name="modalDescription" value={form.promoModal.description} onChange={(event) => setModal("description", event.target.value)} />
        <Input label="Coupon note" name="highlight" value={form.promoModal.highlight} onChange={(event) => setModal("highlight", event.target.value)} />
        <Input label="Image URL" name="modalImage" value={form.promoModal.image} onChange={(event) => setModal("image", event.target.value)} hint="Leave blank for a quiet fallback." />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Button label" name="modalCta" value={form.promoModal.ctaLabel} onChange={(event) => setModal("ctaLabel", event.target.value)} />
          <Select label="Button action" name="modalTarget" value={form.promoModal.ctaTarget} onChange={(event) => setModal("ctaTarget", event.target.value)}>
            {CTA_TARGETS.map((item) => (
              <option key={item} value={item}>{targetLabel[item]}</option>
            ))}
          </Select>
          {form.promoModal.ctaTarget === "category" ? (
            <Select label="Category" name="modalCategory" value={form.promoModal.ctaCategory} onChange={(event) => setModal("ctaCategory", event.target.value)}>
              {appConfig.categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </Select>
          ) : null}
          {form.promoModal.ctaTarget === "product" ? (
            <Select label="Product" name="modalProduct" value={form.promoModal.ctaProductId} onChange={(event) => setModal("ctaProductId", event.target.value)}>
              <option value="">Choose a piece</option>
              {products.map((product) => (
                <option key={product._id} value={product._id}>{product.name}</option>
              ))}
            </Select>
          ) : null}
          <Input label="Delay (ms)" name="delay" type="number" min="0" max="20000" value={form.promoModal.delayMs} onChange={(event) => setModal("delayMs", Number(event.target.value))} />
          <Select label="Frequency" name="frequency" value={form.promoModal.frequency} onChange={(event) => setModal("frequency", event.target.value)}>
            {FREQUENCIES.map((item) => (
              <option key={item} value={item}>{item === "always" ? "Every visit" : "Once per session"}</option>
            ))}
          </Select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setPreview(true)}>Preview modal</Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              loadOfferIntoPush({
                title: form.promoModal.headline || `${appConfig.appName} Special Offer`,
                body: form.promoModal.description || form.promoModal.highlight || "Open the shop to view this offer.",
                image: form.promoModal.image || "",
                targetType:
                  form.promoModal.ctaTarget === "product"
                    ? "product"
                    : form.promoModal.ctaTarget === "category"
                      ? "category"
                      : "catalog",
                targetCategory: form.promoModal.ctaCategory || appConfig.categories[0],
                targetProductId: form.promoModal.ctaProductId || "",
              })
            }
          >
            <Bell size={15} />
            Push this offer
          </Button>
        </div>
      </section>

      <section className="flex items-center justify-between gap-4 rounded-3xl border border-line bg-foam p-5">
        <div>
          <h2 className="font-display text-2xl">Featured collection</h2>
          <p className="mt-1 text-sm text-muted">Hide the spotlight on the shop even when pieces are marked featured.</p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span>{form.featuredSectionEnabled ? "Active" : "Inactive"}</span>
          <Toggle
            label="Featured section active"
            checked={form.featuredSectionEnabled}
            onChange={(featuredSectionEnabled) => {
              const next = { ...form, featuredSectionEnabled };
              setForm(next);
              persist(next);
            }}
          />
        </div>
      </section>

      <Button disabled={pending} onClick={() => persist(form)}>{pending ? "Saving" : "Save promotions"}</Button>
      <PushBroadcastCard products={products} draftOffer={draftOffer} />
      <PromoOfferDialog config={form.promoModal} open={preview} onClose={() => setPreview(false)} />
    </div>
  );
}
