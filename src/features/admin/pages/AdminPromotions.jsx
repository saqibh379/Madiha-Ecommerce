import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Bell, Layers, Tag } from "lucide-react";
import Input, { Select } from "../../../components/common/Input";
import Button from "../../../components/common/Button";
import Toggle from "../../../components/common/Toggle";
import { AnnouncementStrip } from "../../storefront/components/AnnouncementBar";
import { usePromotions } from "../../../context/PromotionContext";
import { useProducts } from "../../../context/ProductContext";
import { useModals } from "../../../context/ModalContext";
import { useToast } from "../../../context/ToastContext";
import { appConfig } from "../../../config/appConfig";
import { TONES, CTA_TARGETS } from "../../../services/promotionService";

const toneLabel = { dark: "Dark", brand: "Brand", sale: "Sale", info: "Info" };
const targetLabel = { catalog: "Catalog", category: "Category" };

export default function AdminPromotions() {
  const { promotions, savePromotions } = usePromotions();
  const { categories } = useProducts();
  const { activeModal } = useModals();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState(promotions);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => setForm(promotions), [promotions]);

  const setBar = (key, value) =>
    setForm((current) => ({ ...current, announcementBar: { ...current.announcementBar, [key]: value } }));

  const persist = async (next) => {
    setPending(true);
    setError("");
    try {
      const saved = await savePromotions(next);
      setForm(saved);
      toast.success("Promotions saved. The shop updates straight away.");
    } catch (err) {
      setForm(promotions);
      setError(err.message || "Could not save promotions.");
      toast.error(err.message || "Could not save promotions.");
    } finally {
      setPending(false);
    }
  };

  const pushAnnouncement = () => {
    navigate("/admin/push", {
      state: {
        draftOffer: {
          title: `${appConfig.appName} Offer`,
          body: form.announcementBar.message || "Check out our latest offer.",
          targetType: form.announcementBar.ctaTarget === "category" ? "category" : "catalog",
          targetCategory: form.announcementBar.ctaCategory || categories[0] || "Apparel",
        },
      },
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.16em] text-muted">Promotions</p>
        <h1 className="font-display text-4xl">Offers</h1>
        <p className="mt-2 max-w-xl text-sm text-muted">
          Manage the storefront announcement bar and featured spotlight here. Jump to Modals, Discounts, or Push Alerts for dedicated tools.
        </p>
      </div>

      {error ? <p className="text-sm text-clay">{error}</p> : null}

      <div className="grid gap-3 md:grid-cols-3">
        <Link
          to="/admin/modals"
          className="flex items-center justify-between gap-3 rounded-3xl border border-line bg-foam p-4 transition hover:bg-sand/50"
        >
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-muted">
              <Layers size={13} /> Modals
            </p>
            <p className="mt-1 truncate text-sm font-medium">
              {activeModal ? activeModal.internalName : "No active modal"}
            </p>
          </div>
          <ArrowRight size={16} className="shrink-0 text-muted" />
        </Link>
        <Link
          to="/admin/discounts"
          className="flex items-center justify-between gap-3 rounded-3xl border border-line bg-foam p-4 transition hover:bg-sand/50"
        >
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-muted">
              <Tag size={13} /> Discounts
            </p>
            <p className="mt-1 text-sm font-medium">Manage promo codes</p>
          </div>
          <ArrowRight size={16} className="shrink-0 text-muted" />
        </Link>
        <Link
          to="/admin/push"
          className="flex items-center justify-between gap-3 rounded-3xl border border-line bg-foam p-4 transition hover:bg-sand/50"
        >
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-muted">
              <Bell size={13} /> Push Alerts
            </p>
            <p className="mt-1 text-sm font-medium">Open composer</p>
          </div>
          <ArrowRight size={16} className="shrink-0 text-muted" />
        </Link>
      </div>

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
        <Input
          label="Message"
          name="barMessage"
          value={form.announcementBar.message}
          onChange={(event) => setBar("message", event.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Button label"
            name="barCta"
            value={form.announcementBar.ctaLabel}
            onChange={(event) => setBar("ctaLabel", event.target.value)}
          />
          <Select
            label="Button action"
            name="barTarget"
            value={form.announcementBar.ctaTarget}
            onChange={(event) => setBar("ctaTarget", event.target.value)}
          >
            {CTA_TARGETS.filter((item) => item !== "product" && item !== "featured").map((item) => (
              <option key={item} value={item}>
                {targetLabel[item]}
              </option>
            ))}
          </Select>
          <Select
            label="Tone"
            name="tone"
            value={form.announcementBar.tone}
            onChange={(event) => setBar("tone", event.target.value)}
          >
            {TONES.map((tone) => (
              <option key={tone} value={tone}>
                {toneLabel[tone]}
              </option>
            ))}
          </Select>
        </div>
        {form.announcementBar.ctaTarget === "category" ? (
          <Select
            label="Category"
            name="barCategory"
            value={form.announcementBar.ctaCategory}
            onChange={(event) => setBar("ctaCategory", event.target.value)}
          >
            {categories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </Select>
        ) : null}
        <Button type="button" variant="secondary" size="sm" onClick={pushAnnouncement}>
          <Bell size={14} />
          Push this offer
        </Button>
      </section>

      <section className="flex items-center justify-between gap-4 rounded-3xl border border-line bg-foam p-5">
        <div>
          <h2 className="font-display text-2xl">Featured collection</h2>
          <p className="mt-1 text-sm text-muted">
            Hide the spotlight on the shop even when pieces are marked featured.
          </p>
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

      <Button disabled={pending} onClick={() => persist(form)}>
        {pending ? "Saving..." : "Save promotions"}
      </Button>
    </div>
  );
}
