export const DEFAULT_DELIVERY_TIME = "2–4 working days across Pakistan";
export const DEFAULT_STORE_ADDRESS = "Karachi, Pakistan";
export const DEFAULT_SUPPORT_EMAIL = "hdexpress965@gmail.com";
export const DEFAULT_PRIVACY_POLICY_UPDATED_AT = "2026-12-27T00:00:00.000Z";
export const MAX_SOCIAL_LINKS = 12;

export const SOCIAL_PLATFORMS = [
  "facebook",
  "instagram",
  "tiktok",
  "youtube",
  "whatsapp",
  "x",
  "custom",
];

export const SOCIAL_PLATFORM_LABELS = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  whatsapp: "WhatsApp",
  x: "X",
  custom: "Website",
};

export const DEFAULT_PRIVACY_POLICY_CONTENT = `## Privacy Policy — MDHexpress

At MDHexpress, we respect your privacy and are committed to protecting the personal information you share with us while browsing or placing an order on our website and mobile app.

## 1. Information We Collect
When you browse MDHexpress or submit a cart/order, we may collect:
- Contact and delivery details you provide: your full name, phone/WhatsApp number, city, delivery address, and optional order notes.
- Order details: selected products, quantities, applied discount codes, and order totals.
- Push notification subscription data (only if you explicitly click "Enable Notifications" on your browser or installed app).

## 2. How We Use Your Information
We use your information strictly to:
- Confirm, process, and deliver your orders smoothly.
- Communicate with you regarding your order status and delivery updates via WhatsApp or phone.
- Send new arrival, restock, or promotional push notifications (only if you have opted in).
- Improve our store catalog, website speed, and customer experience.

## 3. Sharing & Security of Your Data
- We do not sell, rent, or trade your personal information to third parties.
- Your delivery name, phone number, and address are shared only with trusted courier/delivery partners when required to deliver your order.
- Order and subscription records are stored securely with restricted administrative access.

## 4. Cookies, Local Storage & App Updates
MDHexpress uses browser storage and service workers to keep your shopping bag saved, remember dismissed announcements, and deliver fast app updates. You can clear browser storage or uninstall the app at any time from your device settings.

## 5. Push Notifications Control
Push alerts are completely optional. You can unsubscribe at any time using the notification bell icon on MDHexpress or through your browser/device notification settings.

## 6. Your Rights & Contact Us
You may request an update or removal of your saved contact/order details at any time by reaching out to our support team via WhatsApp or our official contact details listed on MDHexpress.

## 7. Updates to This Policy
We may update this Privacy Policy from time to time to reflect store or legal changes. Any updates take effect as soon as they are published on this page.`;

function makeValidationError(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function sanitizeId(rawId, fallbackPrefix = "soc") {
  const raw = String(rawId || "").trim().slice(0, 64);
  if (raw && /^[A-Za-z0-9_-]+$/.test(raw)) return raw;
  return `${fallbackPrefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function buildDefaultSocialLinks(whatsappNumber = "923102708660") {
  const digits = String(whatsappNumber || "").replace(/[^\d]/g, "");
  return [
    { id: "soc_facebook", platform: "facebook", label: "Facebook", url: "", enabled: false },
    { id: "soc_instagram", platform: "instagram", label: "Instagram", url: "", enabled: false },
    { id: "soc_tiktok", platform: "tiktok", label: "TikTok", url: "", enabled: false },
    { id: "soc_youtube", platform: "youtube", label: "YouTube", url: "", enabled: false },
    {
      id: "soc_whatsapp",
      platform: "whatsapp",
      label: "WhatsApp",
      url: digits.length >= 8 ? `https://wa.me/${digits}` : "",
      enabled: digits.length >= 8,
    },
    { id: "soc_x", platform: "x", label: "X", url: "", enabled: false },
  ];
}

export function validateHttpsSocialUrl(rawUrl, { required = false, label = "Social link" } = {}) {
  const value = String(rawUrl ?? "").trim();
  if (!value) {
    if (required) {
      throw makeValidationError(`${label}: enter a valid https:// URL for enabled links.`);
    }
    return "";
  }
  if (value.length > 500 || /\s/.test(value)) {
    throw makeValidationError(`${label}: only valid https:// URLs are allowed.`);
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw makeValidationError(`${label}: only valid https:// URLs are allowed.`);
  }

  if (
    parsed.protocol !== "https:" ||
    Boolean(parsed.username) ||
    Boolean(parsed.password) ||
    !parsed.hostname ||
    !parsed.hostname.includes(".")
  ) {
    throw makeValidationError(`${label}: only valid https:// URLs are allowed.`);
  }

  return value;
}

export function isValidHttpsSocialUrl(rawUrl) {
  const value = String(rawUrl ?? "").trim();
  if (!value) return false;
  try {
    validateHttpsSocialUrl(value, { required: true });
    return true;
  } catch {
    return false;
  }
}

export function validateSupportEmail(rawEmail) {
  const email = String(rawEmail ?? "").trim();
  if (!email) return "";
  if (email.length > 160 || /\s/.test(email)) {
    throw makeValidationError("Enter a valid support email address.");
  }
  const atIndex = email.indexOf("@");
  if (atIndex <= 0 || email.indexOf("@", atIndex + 1) !== -1) {
    throw makeValidationError("Enter a valid support email address.");
  }
  const domain = email.slice(atIndex + 1);
  const dotIndex = domain.lastIndexOf(".");
  if (dotIndex <= 0 || dotIndex >= domain.length - 1) {
    throw makeValidationError("Enter a valid support email address.");
  }
  return email;
}

function normalizeSocialLinkItem(item, index) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  const platform = SOCIAL_PLATFORMS.includes(item.platform) ? item.platform : "custom";
  const defaultLabel = SOCIAL_PLATFORM_LABELS[platform] || "Website";
  const rawLabel = String(item.label || "").trim().slice(0, 60);
  const label = rawLabel || defaultLabel;
  const safeUrl = isValidHttpsSocialUrl(item.url) ? String(item.url).trim() : "";
  return {
    id: sanitizeId(item.id, `soc_${platform}_${index}`),
    platform,
    label,
    url: safeUrl,
    enabled: Boolean(item.enabled) && Boolean(safeUrl),
  };
}

export function normalizeSettingsRecord(doc = {}, baseDefaults = {}) {
  const source = doc && typeof doc === "object" && !Array.isArray(doc) ? doc : {};
  const defaults = baseDefaults && typeof baseDefaults === "object" ? baseDefaults : {};

  const storeName =
    typeof source.storeName === "string" && source.storeName.trim()
      ? source.storeName.trim()
      : String(defaults.storeName || "MDHexpress").trim();
  const tagline =
    typeof source.tagline === "string" ? source.tagline : String(defaults.tagline || "");
  const announcement =
    typeof source.announcement === "string"
      ? source.announcement
      : String(defaults.announcement || "");
  const whatsappNumber = String(
    source.whatsappNumber ?? defaults.whatsappNumber ?? "923102708660",
  ).replace(/[^\d]/g, "");
  const currency = String(source.currency ?? defaults.currency ?? "PKR")
    .trim()
    .toUpperCase();
  const deliveryFeeNum = Number(source.deliveryFee ?? defaults.deliveryFee ?? 250);
  const thresholdNum = Number(
    source.freeDeliveryThreshold ?? defaults.freeDeliveryThreshold ?? 8000,
  );

  const deliveryTime =
    typeof source.deliveryTime === "string"
      ? source.deliveryTime.trim().slice(0, 160)
      : typeof defaults.deliveryTime === "string"
        ? defaults.deliveryTime.trim().slice(0, 160)
        : DEFAULT_DELIVERY_TIME;

  const storeAddress =
    typeof source.storeAddress === "string"
      ? source.storeAddress.trim().slice(0, 300)
      : typeof defaults.storeAddress === "string"
        ? defaults.storeAddress.trim().slice(0, 300)
        : DEFAULT_STORE_ADDRESS;

  const supportEmail =
    typeof source.supportEmail === "string"
      ? source.supportEmail.trim().slice(0, 160)
      : typeof defaults.supportEmail === "string"
        ? defaults.supportEmail.trim().slice(0, 160)
        : DEFAULT_SUPPORT_EMAIL;

  const rawSocial = Array.isArray(source.socialLinks) && source.socialLinks.length > 0
    ? source.socialLinks
    : Array.isArray(defaults.socialLinks) && defaults.socialLinks.length > 0
      ? defaults.socialLinks
      : buildDefaultSocialLinks(whatsappNumber);

  const socialLinks = rawSocial
    .slice(0, MAX_SOCIAL_LINKS)
    .map((item, idx) => normalizeSocialLinkItem(item, idx))
    .filter(Boolean);

  const finalSocialLinks =
    socialLinks.length > 0 ? socialLinks : buildDefaultSocialLinks(whatsappNumber);

  const rawPolicy =
    source.privacyPolicy && typeof source.privacyPolicy === "object" && !Array.isArray(source.privacyPolicy)
      ? source.privacyPolicy
      : null;
  const rawPolicyContent = String(rawPolicy?.content || "").trim();
  const defaultPolicy =
    defaults.privacyPolicy && typeof defaults.privacyPolicy === "object"
      ? defaults.privacyPolicy
      : null;

  const privacyPolicy = rawPolicyContent
    ? {
        content: rawPolicyContent.slice(0, 15000),
        updatedAt: rawPolicy?.updatedAt || source.updatedAt || DEFAULT_PRIVACY_POLICY_UPDATED_AT,
      }
    : {
        content: String(defaultPolicy?.content || DEFAULT_PRIVACY_POLICY_CONTENT).trim(),
        updatedAt:
          rawPolicy?.updatedAt ||
          defaultPolicy?.updatedAt ||
          source.updatedAt ||
          DEFAULT_PRIVACY_POLICY_UPDATED_AT,
      };

  return {
    ...(source._id ? { _id: source._id } : {}),
    storeName,
    tagline,
    announcement,
    whatsappNumber,
    currency: currency.length === 3 ? currency : "PKR",
    deliveryFee: Number.isFinite(deliveryFeeNum) && deliveryFeeNum >= 0 ? deliveryFeeNum : 250,
    freeDeliveryThreshold: Number.isFinite(thresholdNum) && thresholdNum >= 0 ? thresholdNum : 8000,
    deliveryTime,
    storeAddress,
    supportEmail,
    socialLinks: finalSocialLinks,
    privacyPolicy,
    ...(source.createdAt ? { createdAt: source.createdAt } : {}),
    ...(source.updatedAt ? { updatedAt: source.updatedAt } : {}),
  };
}

export function sanitizeSettingsPayload(
  input,
  { existingDoc = null, partial = false, baseDefaults = {} } = {},
) {
  const safeInput = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const baseline = normalizeSettingsRecord(existingDoc || {}, baseDefaults);

  const merged = partial
    ? {
        ...baseline,
        ...safeInput,
        privacyPolicy:
          safeInput.privacyPolicy && typeof safeInput.privacyPolicy === "object" && !Array.isArray(safeInput.privacyPolicy)
            ? { ...baseline.privacyPolicy, ...safeInput.privacyPolicy }
            : baseline.privacyPolicy,
      }
    : {
        ...safeInput,
        deliveryTime:
          safeInput.deliveryTime !== undefined ? safeInput.deliveryTime : baseline.deliveryTime,
        storeAddress:
          safeInput.storeAddress !== undefined ? safeInput.storeAddress : baseline.storeAddress,
        supportEmail:
          safeInput.supportEmail !== undefined ? safeInput.supportEmail : baseline.supportEmail,
        socialLinks:
          safeInput.socialLinks !== undefined ? safeInput.socialLinks : baseline.socialLinks,
        privacyPolicy:
          safeInput.privacyPolicy !== undefined ? safeInput.privacyPolicy : baseline.privacyPolicy,
      };

  const storeName = String(merged.storeName || "").trim();
  const tagline = String(merged.tagline || "").trim();
  const announcement = String(merged.announcement || "").trim();
  const whatsappNumber = String(merged.whatsappNumber || "").replace(/[^\d]/g, "");
  const currency = String(merged.currency || "PKR").trim().toUpperCase();
  const deliveryFee = Number(merged.deliveryFee);
  const freeDeliveryThreshold = Number(merged.freeDeliveryThreshold);

  if (storeName.length < 2) throw makeValidationError("Store name is too short.");
  if (storeName.length > 120) throw makeValidationError("Store name must be 120 characters or fewer.");
  if (tagline.length > 200) throw makeValidationError("Tagline must be 200 characters or fewer.");
  if (announcement.length > 240) throw makeValidationError("Announcement must be 240 characters or fewer.");
  if (whatsappNumber.length < 8 || whatsappNumber.length > 18) {
    throw makeValidationError("Enter a WhatsApp number with country code.");
  }
  if (currency.length !== 3 || !/^[A-Z]{3}$/.test(currency)) {
    throw makeValidationError("Currency must be a 3-letter code.");
  }
  if (!Number.isFinite(deliveryFee) || deliveryFee < 0) {
    throw makeValidationError("Delivery fee must be zero or more.");
  }
  if (!Number.isFinite(freeDeliveryThreshold) || freeDeliveryThreshold < 0) {
    throw makeValidationError("Free-delivery threshold must be zero or more.");
  }

  const deliveryTime = String(merged.deliveryTime ?? "").trim();
  if (deliveryTime.length > 160) {
    throw makeValidationError("Delivery time must be 160 characters or fewer.");
  }

  const storeAddress = String(merged.storeAddress ?? "").trim();
  if (storeAddress.length > 300) {
    throw makeValidationError("Store address must be 300 characters or fewer.");
  }

  const supportEmail = validateSupportEmail(merged.supportEmail);

  if (!Array.isArray(merged.socialLinks)) {
    throw makeValidationError("Social links must be a list.");
  }
  if (merged.socialLinks.length > MAX_SOCIAL_LINKS) {
    throw makeValidationError(`You can save up to ${MAX_SOCIAL_LINKS} social links.`);
  }

  const seenIds = new Set();
  const socialLinks = merged.socialLinks.map((item, idx) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw makeValidationError("Invalid social link entry.");
    }
    const platform = String(item.platform || "").trim().toLowerCase();
    if (!SOCIAL_PLATFORMS.includes(platform)) {
      throw makeValidationError(`Unsupported social platform: ${platform || "unknown"}.`);
    }
    const defaultLabel = SOCIAL_PLATFORM_LABELS[platform] || "Website";
    const label = String(item.label || defaultLabel).trim();
    if (!label || label.length > 60) {
      throw makeValidationError("Social link label must be between 1 and 60 characters.");
    }
    const enabled = Boolean(item.enabled);
    const url = validateHttpsSocialUrl(item.url, { required: enabled, label });

    let id = sanitizeId(item.id, `soc_${platform}_${idx}`);
    if (seenIds.has(id)) {
      id = `${id}_${idx}`;
    }
    seenIds.add(id);

    return {
      id,
      platform,
      label,
      url,
      enabled,
    };
  });

  const rawPolicyContent =
    merged.privacyPolicy && typeof merged.privacyPolicy === "object"
      ? String(merged.privacyPolicy.content ?? "").trim()
      : String(merged.privacyPolicy ?? "").trim();

  if (!rawPolicyContent) {
    throw makeValidationError("Privacy policy content cannot be empty.");
  }
  if (rawPolicyContent.length > 15000) {
    throw makeValidationError("Privacy policy content must be 15,000 characters or fewer.");
  }

  const existingPolicyContent = String(existingDoc?.privacyPolicy?.content || "").trim();
  const existingPolicyUpdatedAt = existingDoc?.privacyPolicy?.updatedAt || null;
  const policyChanged =
    !existingPolicyUpdatedAt || rawPolicyContent !== existingPolicyContent;

  const privacyPolicy = {
    content: rawPolicyContent,
    updatedAt: policyChanged
      ? new Date().toISOString()
      : new Date(existingPolicyUpdatedAt).toISOString(),
  };

  return {
    storeName,
    tagline,
    announcement,
    whatsappNumber,
    currency,
    deliveryFee,
    freeDeliveryThreshold,
    deliveryTime,
    storeAddress,
    supportEmail,
    socialLinks,
    privacyPolicy,
  };
}
