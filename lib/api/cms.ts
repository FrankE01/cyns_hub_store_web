import type { StorefrontSections } from "../types";
import { adminApi, publicApi, toApiError, type ApiSchemas } from "./client";
import { BRAND_FALLBACK_IMAGE } from "./mappers";

function toNumber(value: string | number | null | undefined, fallback: number): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isNaN(parsed) ? fallback : parsed;
  }
  return fallback;
}

export const DEFAULT_STOREFRONT_SECTIONS: StorefrontSections = {
  announcement: {
    enabled: true,
    text: "Pre-orders open for the Festive Drop — Free delivery in Greater Accra on orders over GH₵ 600",
    linkText: "Shop Now",
    linkHref: "/shop",
  },
  hero: {
    headline:
      "Effortless, elevated female silhouettes tailored for sunlit days and timeless grace.",
    subheadline:
      "Curated drops and limited pre-order collections handcrafted for the modern African woman.",
    backgroundImage: BRAND_FALLBACK_IMAGE,
    ctaText: "Explore Collection",
    ctaLink: "/shop",
    showLogo: true,
  },
  curatedCollections: [],
  policies: {
    freeDeliveryThreshold: 600,
    accraDeliveryFee: 35,
    outsideAccraDeliveryFee: 65,
    whatsappNumber: "233240000000",
    momoNumber: "024 123 4567",
    momoAccountName: "CYNTHIA E. / CYN'S HUB",
  },
};

export function mapStorefrontConfig(
  data: ApiSchemas["StorefrontConfigResponse"]
): StorefrontSections {
  return {
    announcement: {
      enabled: data.announcement.enabled ?? true,
      text: data.announcement.text,
      linkText: data.announcement.link_text ?? "",
      linkHref: data.announcement.link_href ?? "/shop",
    },
    hero: {
      headline: data.hero.headline,
      subheadline: data.hero.subheadline ?? "",
      backgroundImage: data.hero.background_image || BRAND_FALLBACK_IMAGE,
      ctaText: data.hero.cta_text ?? "Explore Collection",
      ctaLink: data.hero.cta_link ?? "/shop",
      showLogo: data.hero.show_logo ?? true,
    },
    curatedCollections: (data.curated_collections ?? []).map((item) => ({
      id: item.id,
      tag: item.tag ?? "",
      title: item.title,
      linkText: item.link_text ?? "Shop Now",
      linkHref: item.link_href,
      image: item.image || BRAND_FALLBACK_IMAGE,
    })),
    policies: {
      freeDeliveryThreshold: toNumber(data.policies.free_delivery_threshold, 600),
      accraDeliveryFee: toNumber(data.policies.accra_delivery_fee, 35),
      outsideAccraDeliveryFee: toNumber(data.policies.outside_accra_delivery_fee, 65),
      whatsappNumber: data.policies.whatsapp_number ?? "233240000000",
      momoNumber: data.policies.momo_number ?? "024 123 4567",
      momoAccountName: data.policies.momo_account_name ?? "CYNTHIA E. / CYN'S HUB",
    },
  };
}

export async function fetchStorefrontConfig(): Promise<StorefrontSections> {
  try {
    const { data, response } = await publicApi.GET("/api/v1/storefront/config");
    if (!response.ok || !data) {
      return DEFAULT_STOREFRONT_SECTIONS;
    }
    return mapStorefrontConfig(data);
  } catch {
    return DEFAULT_STOREFRONT_SECTIONS;
  }
}

export async function adminUpdateStorefrontConfig(
  sections: Partial<StorefrontSections>
): Promise<StorefrontSections> {
  const payload: ApiSchemas["StorefrontConfigUpdate"] = {};

  if (sections.announcement) {
    payload.announcement = {
      enabled: sections.announcement.enabled,
      text: sections.announcement.text,
      link_text: sections.announcement.linkText,
      link_href: sections.announcement.linkHref,
    };
  }

  if (sections.hero) {
    payload.hero = {
      headline: sections.hero.headline,
      subheadline: sections.hero.subheadline,
      background_image: sections.hero.backgroundImage,
      cta_text: sections.hero.ctaText,
      cta_link: sections.hero.ctaLink,
      show_logo: sections.hero.showLogo,
    };
  }

  if (sections.curatedCollections) {
    payload.curated_collections = sections.curatedCollections.map((item) => ({
      id: item.id,
      tag: item.tag,
      title: item.title,
      link_text: item.linkText,
      link_href: item.linkHref,
      image: item.image,
    }));
  }

  if (sections.policies) {
    payload.policies = {
      free_delivery_threshold: sections.policies.freeDeliveryThreshold,
      accra_delivery_fee: sections.policies.accraDeliveryFee,
      outside_accra_delivery_fee: sections.policies.outsideAccraDeliveryFee,
      whatsapp_number: sections.policies.whatsappNumber,
      momo_number: sections.policies.momoNumber,
      momo_account_name: sections.policies.momoAccountName,
    };
  }

  const { data, error, response } = await adminApi.PATCH(
    "/api/v1/admin/cms/storefront",
    { body: payload }
  );

  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to save storefront settings.");
  }

  return mapStorefrontConfig(data);
}
