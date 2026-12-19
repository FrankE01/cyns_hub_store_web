export {
  API_BASE_URL,
  getApiBaseUrl,
  ApiError,
  adminApi,
  clearAuthTokens,
  getAccessToken,
  getApiErrorMessage,
  getRefreshToken,
  publicApi,
  setAuthTokens,
  subscribeToAuthFailure,
  toApiError,
  type ApiPaths,
  type ApiSchemas,
} from "./client";

export {
  fetchCategories,
  fetchProductBySlug,
  fetchProducts,
  fetchRelatedProducts,
  type PaginatedProducts,
  type ProductQueryParams,
} from "./catalog";

export {
  BRAND_FALLBACK_IMAGE,
  mapCategoryResponse,
  mapOrderResponse,
  mapProductResponse,
  mapVariantResponse,
} from "./mappers";

export {
  createOrder,
  fetchCheckoutQuote,
  fetchOrderByReference,
  initializePaystackPayment,
  submitManualMoMoPayment,
  verifyPaystackPayment,
} from "./checkout";

export {
  flushAnalyticsQueue,
  getAnalyticsSessionId,
  getStoredAttribution,
  trackEvent,
  type StoredAttribution,
  type TrackEventDetails,
} from "./analytics";

export {
  adminCreateCategory,
  adminCreateProduct,
  adminDeleteCategory,
  adminDeleteProduct,
  adminGetAnalyticsAcquisition,
  adminGetAnalyticsFunnel,
  adminGetAnalyticsOverview,
  adminGetAnalyticsProducts,
  adminGetProduct,
  adminListCategories,
  adminListOrders,
  adminListPayments,
  adminListProducts,
  adminRejectPayment,
  adminUpdateCategory,
  adminUpdateOrderStatus,
  adminUpdateProduct,
  adminVerifyPayment,
} from "./admin";

export {
  DEFAULT_STOREFRONT_SECTIONS,
  adminUpdateStorefrontConfig,
  fetchStorefrontConfig,
  mapStorefrontConfig,
} from "./cms";

export { requestUploadSignature, uploadAdminMedia } from "./media";
