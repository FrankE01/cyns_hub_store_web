import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startMockApi } from "../e2e/mock-api/server.mjs";

describe("e2e mock API", () => {
  let mockApi: { url: string; close: () => Promise<void> };

  beforeAll(async () => {
    vi.unstubAllGlobals();
    mockApi = await startMockApi({ port: 0, host: "127.0.0.1" });
  });

  afterAll(async () => {
    await mockApi.close();
  });

  async function request(
    path: string,
    init?: { method?: string; body?: unknown; token?: string },
  ) {
    const response = await fetch(`${mockApi.url}${path}`, {
      method: init?.method ?? "GET",
      headers: {
        "content-type": "application/json",
        ...(init?.token ? { authorization: `Bearer ${init.token}` } : {}),
      },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const text = await response.text();
    return {
      status: response.status,
      json: text ? JSON.parse(text) : null,
    };
  }

  it("serves fixture catalog products and categories", async () => {
    const health = await request("/api/v1/");
    expect(health.status).toBe(200);

    const categories = await request("/api/v1/categories");
    expect(categories.status).toBe(200);
    expect(categories.json.some((category: { slug: string }) => category.slug === "dresses")).toBe(
      true,
    );

    const products = await request("/api/v1/products?page_size=100");
    expect(products.status).toBe(200);
    expect(
      products.json.items.some((product: { slug: string }) => product.slug === "solene-blazer"),
    ).toBe(true);

    const dresses = await request("/api/v1/products?category=dresses");
    expect(
      dresses.json.items.every((product: { category: { slug: string } }) => product.category.slug === "dresses"),
    ).toBe(true);

    const product = await request("/api/v1/products/solene-blazer");
    expect(product.status).toBe(200);
    expect(product.json.name).toBe("Solene Blazer");
    expect(Number(product.json.price)).toBe(750);
  });

  it("authenticates the e2e admin fixture and rejects invalid credentials", async () => {
    const invalid = await request("/api/v1/auth/login", {
      method: "POST",
      body: { email: "wrong@cynshub.com", password: "wrongpassword" },
    });
    expect(invalid.status).toBe(401);
    expect(invalid.json.detail).toMatch(/invalid email or password/i);

    const login = await request("/api/v1/auth/login", {
      method: "POST",
      body: { email: "admin@cynshub.com", password: "admin123456" },
    });
    expect(login.status).toBe(200);
    expect(login.json.access_token).toBeTruthy();

    const me = await request("/api/v1/auth/me", { token: login.json.access_token });
    expect(me.status).toBe(200);
    expect(me.json.email).toBe("admin@cynshub.com");

    const orders = await request("/api/v1/admin/orders?page_size=100", {
      token: login.json.access_token,
    });
    expect(orders.status).toBe(200);
    expect(
      orders.json.items.some((order: { customer_name: string }) =>
        /ama owusu/i.test(order.customer_name),
      ),
    ).toBe(true);
  });

  it("quotes and creates a checkout order from fixture catalog items", async () => {
    const quote = await request("/api/v1/checkout/quote", {
      method: "POST",
      body: {
        items: [{ product_id: "prod-3", variant_id: "v-sb-2", quantity: 1 }],
        delivery_region: "Greater Accra",
      },
    });
    expect(quote.status).toBe(200);
    expect(quote.json.can_checkout).toBe(true);
    expect(quote.json.subtotal).toBe("750.00");

    const order = await request("/api/v1/orders", {
      method: "POST",
      body: {
        customer_name: "Akosua Boateng",
        customer_phone: "0245551234",
        delivery_region: "Greater Accra",
        delivery_address: "Airport Residential Area",
        payment_method: "cash_on_delivery",
        items: [{ product_id: "prod-3", variant_id: "v-sb-2", quantity: 1 }],
      },
    });
    expect(order.status).toBe(200);
    expect(order.json.reference).toMatch(/^CYN-/);

    const fetched = await request(`/api/v1/orders/${order.json.reference}`);
    expect(fetched.status).toBe(200);
    expect(fetched.json.customer_name).toBe("Akosua Boateng");
  });
});
