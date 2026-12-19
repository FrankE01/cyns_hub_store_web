import type { Category, Order, Product } from "../types";
import { adminApi, toApiError, type ApiSchemas } from "./client";
import {
  mapCategoryResponse,
  mapOrderResponse,
  mapProductResponse,
} from "./mappers";

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function adminListCategories(): Promise<Category[]> {
  const { data, error, response } = await adminApi.GET("/api/v1/admin/categories");
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to load categories.");
  }
  return data.map(mapCategoryResponse);
}

export async function adminCreateCategory(
  payload: ApiSchemas["CategoryCreate"]
): Promise<Category> {
  const { data, error, response } = await adminApi.POST("/api/v1/admin/categories", {
    body: payload,
  });
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to create category.");
  }
  return mapCategoryResponse(data);
}

export async function adminUpdateCategory(
  categoryId: string,
  payload: ApiSchemas["CategoryUpdate"]
): Promise<Category> {
  const { data, error, response } = await adminApi.PATCH(
    "/api/v1/admin/categories/{category_id}",
    {
      params: { path: { category_id: categoryId } },
      body: payload,
    }
  );
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to update category.");
  }
  return mapCategoryResponse(data);
}

export async function adminDeleteCategory(categoryId: string): Promise<void> {
  const { error, response } = await adminApi.DELETE(
    "/api/v1/admin/categories/{category_id}",
    {
      params: { path: { category_id: categoryId } },
    }
  );
  if (!response.ok) {
    throw toApiError(error, response, "Failed to delete category.");
  }
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export async function adminListProducts(params?: {
  search?: string;
  page?: number;
  page_size?: number;
}): Promise<{ items: Product[]; total: number; page: number; pages: number }> {
  const { data, error, response } = await adminApi.GET("/api/v1/admin/products", {
    params: {
      query: {
        search: params?.search,
        page: params?.page ?? 1,
        page_size: params?.page_size ?? 100,
      },
    },
  });
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to load products.");
  }
  return {
    items: data.items.map(mapProductResponse),
    total: data.total,
    page: data.page,
    pages: data.pages,
  };
}

export async function adminGetProduct(productId: string): Promise<Product> {
  const { data, error, response } = await adminApi.GET(
    "/api/v1/admin/products/{product_id}",
    {
      params: { path: { product_id: productId } },
    }
  );
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to load product.");
  }
  return mapProductResponse(data);
}

export async function adminCreateProduct(
  payload: ApiSchemas["ProductCreate"]
): Promise<Product> {
  const { data, error, response } = await adminApi.POST("/api/v1/admin/products", {
    body: payload,
  });
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to create product.");
  }
  return mapProductResponse(data);
}

export async function adminUpdateProduct(
  productId: string,
  payload: ApiSchemas["ProductUpdate"]
): Promise<Product> {
  const { data, error, response } = await adminApi.PATCH(
    "/api/v1/admin/products/{product_id}",
    {
      params: { path: { product_id: productId } },
      body: payload,
    }
  );
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to update product.");
  }
  return mapProductResponse(data);
}

export async function adminDeleteProduct(productId: string): Promise<void> {
  const { error, response } = await adminApi.DELETE(
    "/api/v1/admin/products/{product_id}",
    {
      params: { path: { product_id: productId } },
    }
  );
  if (!response.ok) {
    throw toApiError(error, response, "Failed to delete product.");
  }
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export async function adminListOrders(params?: {
  status?: ApiSchemas["FulfillmentStatus"];
  payment_status?: ApiSchemas["PaymentStatus"];
  search?: string;
  page?: number;
  page_size?: number;
}): Promise<{ items: Order[]; total: number; page: number; pages: number }> {
  const { data, error, response } = await adminApi.GET("/api/v1/admin/orders", {
    params: {
      query: {
        status: params?.status,
        payment_status: params?.payment_status,
        search: params?.search,
        page: params?.page ?? 1,
        page_size: params?.page_size ?? 100,
      },
    },
  });
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to load orders.");
  }
  return {
    items: data.items.map(mapOrderResponse),
    total: data.total,
    page: data.page,
    pages: data.pages,
  };
}

export async function adminUpdateOrderStatus(
  orderId: string,
  payload: ApiSchemas["OrderStatusUpdate"]
): Promise<Order> {
  const { data, error, response } = await adminApi.PATCH(
    "/api/v1/admin/orders/{order_id}/status",
    {
      params: { path: { order_id: orderId } },
      body: payload,
    }
  );
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to update order status.");
  }
  return mapOrderResponse(data);
}

// ---------------------------------------------------------------------------
// Payments (Manual MoMo Verification & Listing)
// ---------------------------------------------------------------------------

export async function adminListPayments(params?: {
  status?: ApiSchemas["PaymentStatus"];
  provider?: string;
  page?: number;
  page_size?: number;
}): Promise<ApiSchemas["PaymentListResponse"]> {
  const { data, error, response } = await adminApi.GET("/api/v1/admin/payments", {
    params: {
      query: {
        status: params?.status,
        provider: params?.provider,
        page: params?.page ?? 1,
        page_size: params?.page_size ?? 50,
      },
    },
  });
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to load payments.");
  }
  return data;
}

export async function adminVerifyPayment(
  paymentId: string,
  notes?: string
): Promise<ApiSchemas["PaymentResponse"]> {
  const { data, error, response } = await adminApi.POST(
    "/api/v1/admin/payments/{payment_id}/verify",
    {
      params: { path: { payment_id: paymentId } },
      body: notes ? { notes } : undefined,
    }
  );
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to verify payment.");
  }
  return data;
}

export async function adminRejectPayment(
  paymentId: string,
  reason: string
): Promise<ApiSchemas["PaymentResponse"]> {
  const { data, error, response } = await adminApi.POST(
    "/api/v1/admin/payments/{payment_id}/reject",
    {
      params: { path: { payment_id: paymentId } },
      body: { reason },
    }
  );
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to reject payment.");
  }
  return data;
}

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

export async function adminGetAnalyticsOverview(params?: {
  start_date?: string;
  end_date?: string;
}): Promise<ApiSchemas["AnalyticsOverviewResponse"]> {
  const { data, error, response } = await adminApi.GET(
    "/api/v1/admin/analytics/overview",
    { params: { query: params } }
  );
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to load analytics overview.");
  }
  return data;
}

export async function adminGetAnalyticsAcquisition(params?: {
  start_date?: string;
  end_date?: string;
}): Promise<ApiSchemas["AcquisitionAnalyticsResponse"]> {
  const { data, error, response } = await adminApi.GET(
    "/api/v1/admin/analytics/acquisition",
    { params: { query: params } }
  );
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to load acquisition analytics.");
  }
  return data;
}

export async function adminGetAnalyticsFunnel(params?: {
  start_date?: string;
  end_date?: string;
}): Promise<ApiSchemas["FunnelAnalyticsResponse"]> {
  const { data, error, response } = await adminApi.GET(
    "/api/v1/admin/analytics/funnel",
    { params: { query: params } }
  );
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to load funnel analytics.");
  }
  return data;
}

export async function adminGetAnalyticsProducts(params?: {
  start_date?: string;
  end_date?: string;
  limit?: number;
}): Promise<ApiSchemas["ProductAnalyticsResponse"]> {
  const { data, error, response } = await adminApi.GET(
    "/api/v1/admin/analytics/products",
    { params: { query: params } }
  );
  if (!response.ok || !data) {
    throw toApiError(error, response, "Failed to load product analytics.");
  }
  return data;
}
