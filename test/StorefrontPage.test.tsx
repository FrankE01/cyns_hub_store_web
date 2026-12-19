import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import StorefrontPage from "@/app/(storefront)/page";
import { CartProvider } from "@/lib/store/cart";
import { PRODUCTS } from "@/lib/data/products";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  const { PRODUCTS: fixtureProducts } = await import("@/lib/data/products");
  return {
    ...actual,
    fetchProducts: vi.fn().mockResolvedValue({
      items: fixtureProducts,
      total: fixtureProducts.length,
      page: 1,
      pageSize: 20,
      pages: 1,
    }),
    trackEvent: vi.fn(),
  };
});

describe("Storefront Page Component", () => {
  it("renders hero logo and mocked catalog products", async () => {
    render(
      <CartProvider>
        <StorefrontPage />
      </CartProvider>
    );

    // Hero Logo
    expect(screen.getByTestId("brand-logo")).toBeInTheDocument();
    expect(screen.getByText(/cyn's hub/i)).toBeInTheDocument();

    // Section headings
    expect(
      screen.getByRole("heading", { level: 2, name: /new arrivals/i })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { level: 2, name: /the pre-order collection/i })
    ).toBeInTheDocument();

    expect(await screen.findByText(PRODUCTS[0].name)).toBeInTheDocument();
  });

  it("renders customer social proof ratings", () => {
    render(
      <CartProvider>
        <StorefrontPage />
      </CartProvider>
    );

    expect(screen.getByText(/ratings and reviews/i)).toBeInTheDocument();
    expect(screen.getAllByText("4.8").length).toBeGreaterThan(0);
    expect(screen.getByText(/3,265 ratings/i)).toBeInTheDocument();
  });
});
