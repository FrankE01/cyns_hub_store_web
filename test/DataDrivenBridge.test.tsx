import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, beforeEach, vi } from "vitest";
import React from "react";
import { CartProvider, cartStore } from "../lib/store/cart";
import { StorefrontConfigProvider } from "../lib/store/storefrontConfig";
import CheckoutPage from "../app/(storefront)/checkout/page";
import ProductDetailsClient from "../components/pdp/ProductDetailsClient";
import Footer from "../components/Footer";
import { CATEGORIES, getProductBySlug, getRelatedProducts } from "../lib/data/products";
import { DEFAULT_STOREFRONT_SECTIONS } from "../lib/api";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => "/checkout",
  useSearchParams: () => new URLSearchParams(),
}));

const mockFetchCheckoutQuote = vi.fn();
const mockCreateOrder = vi.fn();
const mockFetchStorefrontConfig = vi.fn();
const mockFetchCategories = vi.fn();

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return {
    ...actual,
    fetchCheckoutQuote: (...args: unknown[]) => mockFetchCheckoutQuote(...args),
    createOrder: (...args: unknown[]) => mockCreateOrder(...args),
    fetchStorefrontConfig: (...args: unknown[]) => mockFetchStorefrontConfig(...args),
    fetchCategories: (...args: unknown[]) => mockFetchCategories(...args),
    fetchProducts: vi.fn().mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 50,
      pages: 0,
    }),
    trackEvent: vi.fn(),
  };
});

describe("API-Backed Storefront & Checkout Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    cartStore.set([]);
    mockFetchStorefrontConfig.mockResolvedValue({
      ...DEFAULT_STOREFRONT_SECTIONS,
      policies: {
        ...DEFAULT_STOREFRONT_SECTIONS.policies,
        whatsappNumber: "233501234567",
      },
    });
    mockFetchCategories.mockResolvedValue(CATEGORIES);
    mockFetchCheckoutQuote.mockResolvedValue({
      items: [],
      subtotal: "450.00",
      delivery_fee: "0.00",
      total: "450.00",
      is_pre_order: false,
      free_delivery_applied: true,
      can_checkout: true,
      validation_errors: [],
    });
    mockCreateOrder.mockResolvedValue({
      id: "ord-1",
      reference: "CYN-TEST-001",
      total: "450.00",
    });
  });

  it("displays live delivery fee from POST /api/v1/checkout/quote", async () => {
    cartStore.set([
      {
        id: "item-1",
        productId: "prod-test",
        productName: "Test Silk Dress",
        slug: "test-silk-dress",
        price: 450,
        image: "/brand-fallback.svg",
        size: "M",
        color: "Olive",
        colorHex: "#475438",
        quantity: 1,
        isPreOrder: false,
      },
    ]);

    render(
      <StorefrontConfigProvider>
        <CartProvider>
          <CheckoutPage />
        </CartProvider>
      </StorefrontConfigProvider>
    );

    await waitFor(() => {
      expect(mockFetchCheckoutQuote).toHaveBeenCalled();
      expect(screen.getAllByText("FREE").length).toBeGreaterThan(0);
    });
  });

  it("submits cash-on-delivery checkout order via POST /api/v1/orders", async () => {
    const user = userEvent.setup();

    cartStore.set([
      {
        id: "item-1",
        productId: "prod-test",
        productName: "Test Silk Dress",
        slug: "test-silk-dress",
        price: 450,
        image: "/brand-fallback.svg",
        size: "M",
        color: "Olive",
        colorHex: "#475438",
        quantity: 1,
        isPreOrder: false,
      },
    ]);

    render(
      <StorefrontConfigProvider>
        <CartProvider>
          <CheckoutPage />
        </CartProvider>
      </StorefrontConfigProvider>
    );

    await user.type(screen.getByPlaceholderText(/e\.g\. Afia Mensah/i), "Serwaa Bonsu");
    await user.type(screen.getByPlaceholderText("024 123 4567"), "0245001122");
    await user.type(screen.getByPlaceholderText(/e\.g\. East Legon/i), "East Legon");
    await user.type(screen.getByPlaceholderText(/e\.g\. GA-183-9201/i), "GA-492-1002");

    // Select Cash on Delivery
    await user.click(screen.getByText(/Cash on Delivery/i));

    const submitBtn = screen.getByRole("button", { name: /Confirm & Place Order/i });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(mockCreateOrder).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith(
        "/checkout/success?reference=CYN-TEST-001&method=cash_on_delivery"
      );
    });
  });

  it("reads WhatsApp number from StorefrontConfigProvider in ProductDetailsClient", async () => {
    const product = getProductBySlug("solene-blazer")!;
    const related = getRelatedProducts(product.id);

    render(
      <StorefrontConfigProvider>
        <CartProvider>
          <ProductDetailsClient product={product} relatedProducts={related} />
        </CartProvider>
      </StorefrontConfigProvider>
    );

    await waitFor(() => {
      const waLink = screen.getByRole("link", { name: /WhatsApp/i });
      expect(waLink.getAttribute("href")).toContain("https://wa.me/233501234567");
    });
  });

  it("renders categories in Footer from StorefrontConfigProvider", async () => {
    render(
      <StorefrontConfigProvider>
        <Footer />
      </StorefrontConfigProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Dresses" })).toBeInTheDocument();
    });
  });
});
