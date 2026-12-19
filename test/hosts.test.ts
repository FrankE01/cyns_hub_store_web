import { describe, expect, it } from "vitest";
import {
  adminOriginFromHost,
  adminRewritePath,
  isAdminHostHeader,
  storefrontOriginFromHost,
} from "@/lib/hosts";
import { isAdminLoginPath, publicAdminPath, toStorefrontHref } from "@/lib/adminPaths";

describe("admin host routing helpers", () => {
  it("detects admin localhost and production admin subdomains", () => {
    expect(isAdminHostHeader("admin.localhost:3000")).toBe(true);
    expect(isAdminHostHeader("admin.cynshub.com")).toBe(true);
    expect(isAdminHostHeader("localhost:3000")).toBe(false);
    expect(isAdminHostHeader("cynshub.com")).toBe(false);
  });

  it("rewrites unprefixed admin-host paths onto the internal route tree", () => {
    expect(adminRewritePath("/")).toBe("/internal");
    expect(adminRewritePath("/login")).toBe("/internal/login");
    expect(adminRewritePath("/orders")).toBe("/internal/orders");
    expect(adminRewritePath("/admin")).toBeNull();
    expect(adminRewritePath("/admin/orders")).toBeNull();
    expect(adminRewritePath("/internal")).toBeNull();
    expect(adminRewritePath("/internal/login")).toBeNull();
    expect(adminRewritePath("/api/v1/auth/login")).toBeNull();
  });

  it("keeps public admin paths unprefixed and storefront links absolute", () => {
    expect(publicAdminPath("/internal")).toBe("/");
    expect(publicAdminPath("/internal/login")).toBe("/login");
    expect(isAdminLoginPath("/login")).toBe(true);
    expect(isAdminLoginPath("/internal/login")).toBe(true);
    expect(isAdminLoginPath("/admin/login")).toBe(false);
    expect(storefrontOriginFromHost("admin.localhost:3000")).toBe(
      "http://localhost:3000",
    );
    expect(adminOriginFromHost("localhost:3000")).toBe(
      "http://admin.localhost:3000",
    );
    expect(toStorefrontHref("/shop", "http://localhost:3000")).toBe(
      "http://localhost:3000/shop",
    );
  });
});
