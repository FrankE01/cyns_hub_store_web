import { NextRequest } from "next/server";
import {
  apiProxyTargetUrl,
  filterProxyRequestHeaders,
  filterProxyResponseHeaders,
} from "@/lib/api/proxy";

interface ApiProxyContext {
  params: Promise<{ path: string[] }>;
}

async function proxyApiRequest(
  request: NextRequest,
  context: ApiProxyContext,
): Promise<Response> {
  const { path } = await context.params;
  const target = apiProxyTargetUrl(path, request.nextUrl.search);
  const headers = filterProxyRequestHeaders(request.headers);
  const init: RequestInit & { duplex?: "half" } = {
    method: request.method,
    headers,
    redirect: "manual",
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
    init.duplex = "half";
  }

  const upstream = await fetch(target, init);
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: filterProxyResponseHeaders(upstream.headers),
  });
}

export const GET = proxyApiRequest;
export const POST = proxyApiRequest;
export const PUT = proxyApiRequest;
export const PATCH = proxyApiRequest;
export const DELETE = proxyApiRequest;
export const OPTIONS = proxyApiRequest;
export const HEAD = proxyApiRequest;
