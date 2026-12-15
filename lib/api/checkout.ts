import { publicApi, toApiError, type ApiSchemas } from "./client";

export async function fetchCheckoutQuote(
  payload: ApiSchemas["QuoteRequest"]
): Promise<ApiSchemas["QuoteResponse"]> {
  const { data, error, response } = await publicApi.POST("/api/v1/checkout/quote", {
    body: payload,
  });

  if (!response.ok || !data) {
    throw toApiError(error, response, "Unable to calculate checkout quote.");
  }

  return data;
}

export async function createOrder(
  payload: ApiSchemas["OrderCreate"]
): Promise<ApiSchemas["OrderResponse"]> {
  const { data, error, response } = await publicApi.POST("/api/v1/orders", {
    body: payload,
  });

  if (!response.ok || !data) {
    throw toApiError(error, response, "Unable to place your order.");
  }

  return data;
}

export async function fetchOrderByReference(
  reference: string,
  phone?: string
): Promise<ApiSchemas["OrderResponse"]> {
  const { data, error, response } = await publicApi.GET("/api/v1/orders/{reference}", {
    params: {
      path: { reference },
      query: phone ? { phone } : undefined,
    },
  });

  if (!response.ok || !data) {
    throw toApiError(error, response, "Order not found.");
  }

  return data;
}

export async function initializePaystackPayment(
  orderReference: string,
  callbackUrl: string
): Promise<ApiSchemas["PaymentInitializeResponse"]> {
  const { data, error, response } = await publicApi.POST("/api/v1/payments/initialize", {
    body: {
      order_reference: orderReference,
      callback_url: callbackUrl,
    },
  });

  if (!response.ok || !data) {
    throw toApiError(error, response, "Unable to initialize Paystack payment.");
  }

  return data;
}

export async function verifyPaystackPayment(
  reference: string
): Promise<ApiSchemas["PaymentResponse"]> {
  const { data, error, response } = await publicApi.GET(
    "/api/v1/payments/verify/{reference}",
    {
      params: {
        path: { reference },
      },
    }
  );

  if (!response.ok || !data) {
    throw toApiError(error, response, "Unable to verify payment.");
  }

  return data;
}

export async function submitManualMoMoPayment(
  payload: ApiSchemas["ManualPaymentSubmitRequest"]
): Promise<ApiSchemas["PaymentResponse"]> {
  const { data, error, response } = await publicApi.POST(
    "/api/v1/payments/manual-submit",
    {
      body: payload,
    }
  );

  if (!response.ok || !data) {
    throw toApiError(error, response, "Unable to submit Mobile Money receipt.");
  }

  return data;
}
