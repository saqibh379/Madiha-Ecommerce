import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Mail, MapPin, MessageCircle, Truck } from "lucide-react";
import { useSettings } from "../../../context/SettingsContext";
import { appConfig } from "../../../config/appConfig";
import { DEFAULT_PRIVACY_POLICY_CONTENT } from "../../../utils/settingsShared";
import { buildWhatsAppUrl } from "../../../utils/whatsapp";

function parsePolicyBlocks(rawContent) {
  const lines = String(rawContent || "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let listItems = [];

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: "list", items: listItems });
      listItems = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }
    if (line.startsWith("## ")) {
      flushList();
      blocks.push({ type: "heading", text: line.slice(3).trim() });
      continue;
    }
    if (line.startsWith("- ")) {
      listItems.push(line.slice(2).trim());
      continue;
    }
    flushList();
    blocks.push({ type: "paragraph", text: line });
  }
  flushList();

  return blocks;
}

function formatDate(value) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-PK", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function PrivacyPolicyPage() {
  const { settings } = useSettings();
  const brandName = settings.storeName || appConfig.appName;
  const content = settings.privacyPolicy?.content || DEFAULT_PRIVACY_POLICY_CONTENT;
  const lastUpdated = formatDate(settings.privacyPolicy?.updatedAt);
  const whatsappUrl = settings.whatsappNumber
    ? buildWhatsAppUrl(
        settings.whatsappNumber,
        `Assalam-o-Alaikum! I have a question regarding the ${brandName} Privacy Policy.`,
      )
    : "";

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const { pageTitle, bodyBlocks } = useMemo(() => {
    const blocks = parsePolicyBlocks(content);
    if (blocks.length > 0 && blocks[0].type === "heading") {
      return { pageTitle: blocks[0].text, bodyBlocks: blocks.slice(1) };
    }
    return { pageTitle: `Privacy Policy — ${brandName}`, bodyBlocks: blocks };
  }, [content, brandName]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-ink"
      >
        <ArrowLeft size={15} />
        Back to shop
      </Link>

      <header className="mt-6 border-b border-line pb-6">
        <p className="text-xs uppercase tracking-[0.18em] text-muted">{brandName}</p>
        <h1 className="mt-2 font-display text-4xl leading-tight tracking-tight sm:text-5xl">
          {pageTitle}
        </h1>
        {lastUpdated ? (
          <p className="mt-3 text-sm text-muted">Last updated: {lastUpdated}</p>
        ) : null}
      </header>

      <article className="mt-8 space-y-5 text-sm leading-7 text-ink/90 sm:text-[15px]">
        {bodyBlocks.map((block, index) => {
          if (block.type === "heading") {
            return (
              <h2
                key={`h-${index}`}
                className="pt-4 font-display text-2xl leading-snug text-ink sm:text-[1.75rem]"
              >
                {block.text}
              </h2>
            );
          }
          if (block.type === "list") {
            return (
              <ul key={`l-${index}`} className="list-disc space-y-2 pl-5 text-ink/85">
                {block.items.map((item, itemIdx) => (
                  <li key={`li-${index}-${itemIdx}`}>{item}</li>
                ))}
              </ul>
            );
          }
          return (
            <p key={`p-${index}`} className="text-ink/85">
              {block.text}
            </p>
          );
        })}
      </article>

      <section className="mt-12 rounded-3xl border border-line bg-foam p-6 sm:p-7">
        <p className="text-xs uppercase tracking-[0.16em] text-muted">Contact & store details</p>
        <h2 className="mt-1 font-display text-2xl">Questions about your privacy?</h2>
        <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          {settings.storeAddress ? (
            <div className="flex items-start gap-2.5">
              <MapPin size={17} className="mt-0.5 shrink-0 text-clay" />
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-muted">Store address</p>
                <p className="mt-0.5 text-ink">{settings.storeAddress}</p>
              </div>
            </div>
          ) : null}
          {settings.deliveryTime ? (
            <div className="flex items-start gap-2.5">
              <Truck size={17} className="mt-0.5 shrink-0 text-clay" />
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-muted">Delivery time</p>
                <p className="mt-0.5 text-ink">{settings.deliveryTime}</p>
              </div>
            </div>
          ) : null}
          {whatsappUrl ? (
            <div className="flex items-start gap-2.5">
              <MessageCircle size={17} className="mt-0.5 shrink-0 text-clay" />
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-muted">WhatsApp</p>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-block text-ink underline underline-offset-4 hover:text-clay"
                >
                  +{settings.whatsappNumber}
                </a>
              </div>
            </div>
          ) : null}
          {settings.supportEmail ? (
            <div className="flex items-start gap-2.5">
              <Mail size={17} className="mt-0.5 shrink-0 text-clay" />
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-muted">Support email</p>
                <a
                  href={`mailto:${settings.supportEmail}`}
                  className="mt-0.5 inline-block break-all text-ink underline underline-offset-4 hover:text-clay"
                >
                  {settings.supportEmail}
                </a>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}
