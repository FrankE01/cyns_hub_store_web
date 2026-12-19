import type { Category, Order, Product, ProductVariant, Size } from "../types";
import type { ApiSchemas } from "./client";

const VALID_SIZES: ReadonlySet<string> = new Set<Size>([
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
]);

export const BRAND_FALLBACK_IMAGE = "/brand-fallback.svg";

function toSize(value: string): Size {
  const upper = value.trim().toUpperCase();
  return VALID_SIZES.has(upper) ? (upper as Size) : "M";
}

function toNumber(value: string | number | null | undefined): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function mapCategoryResponse(
  apiCategory: ApiSchemas["CategoryResponse"]
): Category {
  return {
    id: apiCategory.id,
    name: apiCategory.name,
    slug: apiCategory.slug,
    description: apiCategory.description ?? "",
    image: apiCategory.image_url || BRAND_FALLBACK_IMAGE,
    itemCount: apiCategory.item_count ?? 0,
  };
}

export function mapVariantResponse(
  apiVariant: ApiSchemas["VariantResponse"]
): ProductVariant {
  return {
    id: apiVariant.id,
    size: toSize(apiVariant.size),
    color: apiVariant.color,
    colorHex: apiVariant.color_hex || "#1C1917",
    inStock: apiVariant.is_active && apiVariant.stock_quantity > 0,
    stockCount: apiVariant.stock_quantity,
  };
}

export function mapProductResponse(
  apiProduct: ApiSchemas["ProductResponse"]
): Product {
  const sortedImages = [...(apiProduct.images ?? [])]
    .sort((a, b) => {
      if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
      return a.display_order - b.display_order;
    })
    .map((img) => img.url)
    .filter(Boolean);

  const variants = (apiProduct.variants ?? []).map(mapVariantResponse);

  const availableSizes: Size[] =
    apiProduct.available_sizes?.length > 0
      ? Array.from(new Set(apiProduct.available_sizes.map(toSize)))
      : Array.from(new Set(variants.map((v) => v.size)));

  const availableColors =
    apiProduct.available_colors?.length > 0
      ? apiProduct.available_colors.map((c) => ({
          name: c.name ?? "Standard",
          hex: c.hex ?? "#1C1917",
        }))
      : Array.from(
          new Map(variants.map((v) => [v.color, { name: v.color, hex: v.colorHex }])).values()
        );

  const originalPrice =
    apiProduct.original_price != null ? toNumber(apiProduct.original_price) : undefined;

  return {
    id: apiProduct.id,
    name: apiProduct.name,
    slug: apiProduct.slug,
    category: apiProduct.category?.slug ?? "uncategorized",
    price: toNumber(apiProduct.price),
    originalPrice: originalPrice && originalPrice > 0 ? originalPrice : undefined,
    description: apiProduct.description,
    images: sortedImages.length > 0 ? sortedImages : [BRAND_FALLBACK_IMAGE],
    variants,
    availableSizes,
    availableColors,
    isPreOrder: apiProduct.is_pre_order,
    preOrderDispatchDate: apiProduct.preorder_campaign?.expected_delivery_date,
    preOrderCutoffDate: apiProduct.preorder_campaign?.order_deadline,
    rating: 4.8,
    reviewCount: 0,
    offers: apiProduct.offers ?? [],
    tags: apiProduct.tags ?? [],
    details: {
      fit: apiProduct.details?.fit ?? "",
      fabric: apiProduct.details?.fabric ?? "",
      care: apiProduct.details?.care ?? "",
    },
  };
}

export function mapOrderResponse(apiOrder: ApiSchemas["OrderResponse"]): Order {
  return {
    id: apiOrder.id,
    reference: apiOrder.reference,
    createdAt: apiOrder.created_at,
    customerName: apiOrder.customer_name,
    customerPhone: apiOrder.customer_phone,
    customerEmail: apiOrder.customer_email ?? undefined,
    deliveryRegion: apiOrder.delivery_region,
    deliveryAddress: apiOrder.delivery_address,
    digitalAddress: apiOrder.digital_address ?? undefined,
    deliveryNotes: apiOrder.delivery_notes ?? undefined,
    deliveryFee: toNumber(apiOrder.delivery_fee),
    subtotal: toNumber(apiOrder.subtotal),
    total: toNumber(apiOrder.total),
    paymentMethod: apiOrder.payment_method,
    paymentStatus: apiOrder.payment_status,
    fulfillmentStatus: apiOrder.fulfillment_status,
    isPreOrder: apiOrder.is_pre_order,
    sourceChannel: apiOrder.source_channel ?? undefined,
    items: (apiOrder.items ?? []).map((item) => ({
      id: item.id,
      productId: item.product_id,
      productName: item.product_name,
      slug: item.product_slug,
      image: item.image_url || BRAND_FALLBACK_IMAGE,
      size: toSize(item.size),
      color: item.color,
      price: toNumber(item.unit_price),
      quantity: item.quantity,
      isPreOrder: item.is_pre_order,
    })),
  };
}
