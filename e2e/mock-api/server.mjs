import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

function catalogFilePath() {
  try {
    return join(dirname(fileURLToPath(import.meta.url)), "catalog.json");
  } catch {
    return join(process.cwd(), "e2e/mock-api/catalog.json");
  }
}

const catalog = JSON.parse(readFileSync(catalogFilePath(), "utf8"));
const mockCategories = catalog.categories;
const mockProducts = catalog.products;

const ACCESS_TOKEN = "e2e-access-token";
const REFRESH_TOKEN = "e2e-refresh-token";
const ADMIN_EMAIL = "admin@cynshub.com";
const ADMIN_PASSWORD = "admin123456";

const orders = new Map();

function money(value) {
  return Number(value).toFixed(2);
}

function json(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (chunks.length === 0) return {};
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function bearerToken(req) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice("Bearer ".length);
}

function requireAdmin(req, res) {
  if (bearerToken(req) === ACCESS_TOKEN) return true;
  json(res, 401, { detail: "Not authenticated" });
  return false;
}

function paginate(items, page, pageSize) {
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total: items.length,
    page,
    page_size: pageSize,
    pages: Math.max(1, Math.ceil(items.length / pageSize) || 1),
  };
}

function findProduct(idOrSlug) {
  return mockProducts.find(
    (product) => product.id === idOrSlug || product.slug === idOrSlug,
  );
}

function quoteItems(items) {
  return items.map((item) => {
    const product = findProduct(item.product_id);
    const quantity = item.quantity ?? 1;
    const variant = product?.variants.find((entry) => entry.id === item.variant_id);
    const unitPrice = product ? Number(product.price) : 0;
    return {
      product_id: item.product_id,
      variant_id: item.variant_id ?? null,
      product_name: product?.name ?? "Unknown product",
      product_slug: product?.slug ?? "",
      size: variant?.size ?? product?.available_sizes[0] ?? "M",
      color: variant?.color ?? product?.available_colors[0]?.name ?? "Standard",
      unit_price: money(unitPrice),
      quantity,
      subtotal: money(unitPrice * quantity),
      is_pre_order: product?.is_pre_order ?? false,
      in_stock: Boolean(product),
      error_message: product ? null : "Product is unavailable",
    };
  });
}

function buildQuote(items, deliveryRegion) {
  const quoted = quoteItems(items);
  const subtotal = quoted.reduce((sum, item) => sum + Number(item.subtotal), 0);
  const isAccra = /accra/i.test(deliveryRegion);
  const freeDelivery = subtotal >= 600;
  const deliveryFee = freeDelivery ? 0 : isAccra ? 35 : 65;
  return {
    items: quoted,
    subtotal: money(subtotal),
    delivery_fee: money(deliveryFee),
    total: money(subtotal + deliveryFee),
    is_pre_order: quoted.some((item) => item.is_pre_order),
    estimated_dispatch_date: null,
    free_delivery_applied: freeDelivery,
    can_checkout: quoted.every((item) => item.in_stock),
    validation_errors: quoted
      .filter((item) => !item.in_stock)
      .map((item) => item.error_message)
      .filter(Boolean),
  };
}

function seedOrders() {
  if (orders.size > 0) return;
  const product = findProduct("solene-blazer");
  orders.set("CYN-8429", {
    id: "ord-101",
    reference: "CYN-8429",
    customer_name: "Ama Owusu",
    customer_phone: "+233 24 555 1234",
    customer_email: "ama.owusu@gmail.com",
    delivery_region: "Greater Accra",
    delivery_address: "Apartment 4B, Mirage Residence, Airport Residential Area",
    digital_address: "GA-183-9024",
    delivery_notes: "Call when security gate is reached.",
    subtotal: "750.00",
    delivery_fee: "35.00",
    total: "785.00",
    payment_method: "momo_paystack",
    payment_status: "paid",
    fulfillment_status: "ready_for_dispatch",
    is_pre_order: false,
    estimated_dispatch_date: null,
    source_channel: "instagram",
    items: [
      {
        id: "item-101-1",
        product_id: product.id,
        variant_id: "v-sb-2",
        product_name: product.name,
        product_slug: product.slug,
        image_url: product.images[0]?.url ?? "/brand-fallback.svg",
        variant_sku: "SOLENE-BLAZER-M-BEIGE",
        size: "M",
        color: "Beige",
        unit_price: "750.00",
        quantity: 1,
        subtotal: "750.00",
        is_pre_order: false,
      },
    ],
    status_history: [],
    created_at: "2026-11-08T14:32:00Z",
    updated_at: "2026-11-08T14:32:00Z",
  });
}

function createOrder(payload) {
  const quote = buildQuote(payload.items ?? [], payload.delivery_region ?? "Greater Accra");
  const reference = `CYN-${Math.floor(1000 + Math.random() * 9000)}`;
  const order = {
    id: `ord-${reference.toLowerCase()}`,
    reference,
    customer_name: payload.customer_name ?? "Guest",
    customer_phone: payload.customer_phone ?? "",
    customer_email: payload.customer_email ?? null,
    delivery_region: payload.delivery_region ?? "Greater Accra",
    delivery_address: payload.delivery_address ?? "",
    digital_address: payload.digital_address ?? null,
    delivery_notes: payload.delivery_notes ?? null,
    subtotal: quote.subtotal,
    delivery_fee: quote.delivery_fee,
    total: quote.total,
    payment_method: payload.payment_method ?? "cash_on_delivery",
    payment_status: "pending",
    fulfillment_status: "awaiting_payment",
    is_pre_order: quote.is_pre_order,
    estimated_dispatch_date: null,
    source_channel: "direct",
    items: quote.items.map((item, index) => ({
      id: `${reference}-item-${index + 1}`,
      product_id: item.product_id,
      variant_id: item.variant_id,
      product_name: item.product_name,
      product_slug: item.product_slug,
      image_url: findProduct(item.product_id)?.images[0]?.url ?? "/brand-fallback.svg",
      variant_sku: null,
      size: item.size,
      color: item.color,
      unit_price: item.unit_price,
      quantity: item.quantity,
      subtotal: item.subtotal,
      is_pre_order: item.is_pre_order,
    })),
    status_history: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  orders.set(reference, order);
  return order;
}

function storefrontConfig() {
  return {
    announcement: {
      enabled: true,
      text: "Pre-orders open for the Festive Drop — Free delivery in Greater Accra on orders over GH₵ 600",
      link_text: "Shop Now",
      link_href: "/shop",
    },
    hero: {
      headline:
        "Effortless, elevated female silhouettes tailored for sunlit days and timeless grace.",
      subheadline:
        "Curated drops and limited pre-order collections handcrafted for the modern African woman.",
      background_image: "/brand-fallback.svg",
      cta_text: "Explore Collection",
      cta_link: "/shop",
      show_logo: true,
    },
    curated_collections: [],
    policies: {
      free_delivery_threshold: "600.00",
      accra_delivery_fee: "35.00",
      outside_accra_delivery_fee: "65.00",
      whatsapp_number: "233240000000",
      momo_number: "024 123 4567",
      momo_account_name: "CYNTHIA E. / CYN'S HUB",
    },
    updated_at: "2026-01-01T00:00:00Z",
  };
}

async function handle(req, res) {
  seedOrders();
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  const method = req.method ?? "GET";
  const path = url.pathname.replace(/\/+$/, "") || "/";

  if (method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    });
    res.end();
    return;
  }

  if (method === "GET" && (path === "/api/v1" || path === "/")) {
    json(res, 200, { status: "ok" });
    return;
  }

  if (method === "GET" && path === "/api/v1/categories") {
    json(res, 200, mockCategories);
    return;
  }

  if (method === "GET" && path === "/api/v1/products") {
    const category = url.searchParams.get("category");
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("page_size") ?? "50");
    const filtered = category
      ? mockProducts.filter((product) => product.category.slug === category)
      : mockProducts;
    json(res, 200, paginate(filtered, page, pageSize));
    return;
  }

  const productMatch = path.match(/^\/api\/v1\/products\/([^/]+)$/);
  if (method === "GET" && productMatch) {
    const product = findProduct(decodeURIComponent(productMatch[1]));
    if (!product) {
      json(res, 404, { detail: "Product not found" });
      return;
    }
    json(res, 200, product);
    return;
  }

  if (method === "GET" && path === "/api/v1/storefront/config") {
    json(res, 200, storefrontConfig());
    return;
  }

  if (method === "POST" && path === "/api/v1/auth/login") {
    const body = await readBody(req);
    if (body.email === ADMIN_EMAIL && body.password === ADMIN_PASSWORD) {
      json(res, 200, {
        access_token: ACCESS_TOKEN,
        refresh_token: REFRESH_TOKEN,
        token_type: "bearer",
        expires_in: 3600,
      });
      return;
    }
    json(res, 401, { detail: "Invalid email or password" });
    return;
  }

  if (method === "POST" && path === "/api/v1/auth/refresh") {
    json(res, 200, {
      access_token: ACCESS_TOKEN,
      refresh_token: REFRESH_TOKEN,
      token_type: "bearer",
      expires_in: 3600,
    });
    return;
  }

  if (method === "GET" && path === "/api/v1/auth/me") {
    if (!requireAdmin(req, res)) return;
    json(res, 200, {
      id: "usr-1",
      email: ADMIN_EMAIL,
      full_name: "Cynthia E.",
      role: "admin",
      is_active: true,
      created_at: "2026-01-01T00:00:00Z",
      last_login_at: "2026-01-01T00:00:00Z",
    });
    return;
  }

  if (method === "GET" && path === "/api/v1/admin/categories") {
    if (!requireAdmin(req, res)) return;
    json(res, 200, mockCategories);
    return;
  }

  if (method === "GET" && path === "/api/v1/admin/products") {
    if (!requireAdmin(req, res)) return;
    json(res, 200, paginate(mockProducts, 1, 100));
    return;
  }

  if (method === "GET" && path === "/api/v1/admin/orders") {
    if (!requireAdmin(req, res)) return;
    json(res, 200, paginate([...orders.values()], 1, 100));
    return;
  }

  if (method === "GET" && path === "/api/v1/admin/analytics/funnel") {
    if (!requireAdmin(req, res)) return;
    json(res, 200, {
      period_start: "2026-01-01T00:00:00Z",
      period_end: "2026-01-31T00:00:00Z",
      steps: [
        { step: "page_view", count: 1000, conversion_from_previous: 100, conversion_from_top: 100 },
        { step: "product_view", count: 600, conversion_from_previous: 60, conversion_from_top: 60 },
        { step: "add_to_cart", count: 200, conversion_from_previous: 33.3, conversion_from_top: 20 },
        { step: "checkout_initiated", count: 100, conversion_from_previous: 50, conversion_from_top: 10 },
        { step: "order_completed", count: 50, conversion_from_previous: 50, conversion_from_top: 5 },
      ],
    });
    return;
  }

  if (method === "GET" && path === "/api/v1/admin/analytics/acquisition") {
    if (!requireAdmin(req, res)) return;
    json(res, 200, {
      period_start: "2026-01-01T00:00:00Z",
      period_end: "2026-01-31T00:00:00Z",
      channels: [],
      campaigns: [],
    });
    return;
  }

  if (method === "POST" && path === "/api/v1/checkout/quote") {
    const body = await readBody(req);
    json(res, 200, buildQuote(body.items ?? [], body.delivery_region ?? "Greater Accra"));
    return;
  }

  if (method === "POST" && path === "/api/v1/orders") {
    const body = await readBody(req);
    json(res, 200, createOrder(body));
    return;
  }

  const orderMatch = path.match(/^\/api\/v1\/orders\/([^/]+)$/);
  if (method === "GET" && orderMatch) {
    const order = orders.get(decodeURIComponent(orderMatch[1]));
    if (!order) {
      json(res, 404, { detail: "Order not found" });
      return;
    }
    json(res, 200, order);
    return;
  }

  if (method === "POST" && path === "/api/v1/payments/initialize") {
    const body = await readBody(req);
    json(res, 200, {
      payment_id: "pay-e2e",
      order_reference: body.order_reference ?? "",
      reference: body.order_reference ?? "",
      authorization_url: null,
      access_code: null,
      amount: "0.00",
      currency: "GHS",
    });
    return;
  }

  if (
    method === "POST" &&
    (path === "/api/v1/analytics/events" || path === "/api/v1/analytics/events/batch")
  ) {
    json(res, 202, { accepted: true });
    return;
  }

  json(res, 404, { detail: `No e2e mock for ${method} ${path}` });
}

export async function startMockApi(options = {}) {
  const host = options.host ?? "127.0.0.1";
  const requestedPort = options.port ?? Number(process.env.E2E_MOCK_API_PORT ?? 4010);

  const server = createServer((req, res) => {
    void handle(req, res).catch((error) => {
      json(res, 500, {
        detail: error instanceof Error ? error.message : "Mock API failure",
      });
    });
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(requestedPort, host, () => resolve());
  });

  const address = server.address();
  const port = typeof address === "object" && address ? address.port : requestedPort;

  return {
    url: `http://${host}:${port}`,
    port,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}
