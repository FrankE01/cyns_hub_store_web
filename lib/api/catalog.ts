import type { Category, Product } from "../types";
import { publicApi, type ApiSchemas } from "./client";
import { mapCategoryResponse, mapProductResponse } from "./mappers";

export interface ProductQueryParams {
  category?: string;
  search?: string;
  availability?: ApiSchemas["ProductAvailability"];
  is_featured?: boolean;
  page?: number;
  page_size?: number;
}

export interface PaginatedProducts {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

export async function fetchCategories(): Promise<Category[]> {
  try {
    const { data, response } = await publicApi.GET("/api/v1/categories");
    if (!response.ok || !data) return [];
    return data.map(mapCategoryResponse);
  } catch {
    return [];
  }
}

export async function fetchProducts(
  params: ProductQueryParams = {}
): Promise<PaginatedProducts> {
  try {
    const { data, response } = await publicApi.GET("/api/v1/products", {
      params: {
        query: {
          category: params.category,
          search: params.search,
          availability: params.availability,
          is_featured: params.is_featured,
          page: params.page ?? 1,
          page_size: params.page_size ?? 50,
        },
      },
    });

    if (!response.ok || !data) {
      return { items: [], total: 0, page: 1, pageSize: params.page_size ?? 50, pages: 0 };
    }

    return {
      items: data.items.map(mapProductResponse),
      total: data.total,
      page: data.page,
      pageSize: data.page_size,
      pages: data.pages,
    };
  } catch {
    return { items: [], total: 0, page: 1, pageSize: params.page_size ?? 50, pages: 0 };
  }
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  if (!slug) return null;
  try {
    const { data, response } = await publicApi.GET("/api/v1/products/{slug}", {
      params: {
        path: { slug },
      },
    });
    if (!response.ok || !data) return null;
    return mapProductResponse(data);
  } catch {
    return null;
  }
}

export async function fetchRelatedProducts(
  product: Product,
  limit = 4
): Promise<Product[]> {
  const { items } = await fetchProducts({
    category: product.category !== "uncategorized" ? product.category : undefined,
    page_size: limit + 1,
  });
  const filtered = items.filter((p) => p.id !== product.id);
  if (filtered.length >= limit) {
    return filtered.slice(0, limit);
  }
  const { items: fallbackItems } = await fetchProducts({ page_size: limit + 4 });
  const seen = new Set([product.id, ...filtered.map((p) => p.id)]);
  for (const item of fallbackItems) {
    if (!seen.has(item.id)) {
      filtered.push(item);
      seen.add(item.id);
      if (filtered.length >= limit) break;
    }
  }
  return filtered.slice(0, limit);
}
