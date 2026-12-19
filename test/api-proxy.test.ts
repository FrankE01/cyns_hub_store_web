import { afterEach, describe, expect, it } from "vitest";
import {
  apiProxyBaseUrl,
  apiProxyTargetUrl,
  filterProxyRequestHeaders,
  filterProxyResponseHeaders,
} from "@/lib/api/proxy";

describe("frontend API proxy", () => {
  const originalInternal = process.env.API_INTERNAL_URL;
  const originalPublic = process.env.NEXT_PUBLIC_API_URL;

  afterEach(() => {
    if (originalInternal === undefined) {
      delete process.env.API_INTERNAL_URL;
    } else {
      process.env.API_INTERNAL_URL = originalInternal;
    }
    if (originalPublic === undefined) {
      delete process.env.NEXT_PUBLIC_API_URL;
    } else {
      process.env.NEXT_PUBLIC_API_URL = originalPublic;
    }
  });

  it("builds the upstream URL from the runtime API_INTERNAL_URL", () => {
    process.env.API_INTERNAL_URL = "http://api:8000/";
    expect(apiProxyBaseUrl()).toBe("http://api:8000");
    expect(apiProxyTargetUrl(["v1", "categories"], "?page=1")).toBe(
      "http://api:8000/api/v1/categories?page=1",
    );
  });

  it("strips hop-by-hop request headers and compressed response encoding", () => {
    const requestHeaders = filterProxyRequestHeaders(
      new Headers({
        host: "localhost:3000",
        connection: "keep-alive",
        accept: "application/json",
      }),
    );
    expect(requestHeaders.get("host")).toBeNull();
    expect(requestHeaders.get("connection")).toBeNull();
    expect(requestHeaders.get("accept")).toBe("application/json");

    const responseHeaders = filterProxyResponseHeaders(
      new Headers({
        "content-type": "application/json",
        "content-encoding": "gzip",
        "transfer-encoding": "chunked",
      }),
    );
    expect(responseHeaders.get("content-type")).toBe("application/json");
    expect(responseHeaders.get("content-encoding")).toBeNull();
    expect(responseHeaders.get("transfer-encoding")).toBeNull();
  });
});
