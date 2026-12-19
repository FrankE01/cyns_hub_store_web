import { describe, expect, it } from "vitest";
import { GET } from "@/app/health/route";
import { adminRewritePath, shouldPassthroughProxyPath } from "@/lib/hosts";

describe("frontend health route", () => {
  it("returns 200 with a lightweight ok payload", async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({ status: "ok" });
  });

  it("keeps /health reachable on the admin host", () => {
    expect(shouldPassthroughProxyPath("/health")).toBe(true);
    expect(adminRewritePath("/health")).toBeNull();
  });
});
