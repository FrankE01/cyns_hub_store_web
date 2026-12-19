import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  ADMIN_INTERNAL_REWRITE_HEADER,
  adminRewritePath,
  isAdminHostHeader,
  isInternalAdminPath,
  isReservedAdminPath,
  shouldPassthroughProxyPath,
} from "./lib/hosts";

function rewriteNotFound(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = "/__route_missing__";
  return NextResponse.rewrite(url);
}

export function proxy(request: NextRequest) {
  const host = request.headers.get("host") ?? "";
  const pathname = request.nextUrl.pathname;
  const adminHost = isAdminHostHeader(host);
  const rewrittenInternal =
    request.headers.get(ADMIN_INTERNAL_REWRITE_HEADER) === "1";

  if (shouldPassthroughProxyPath(pathname)) {
    return NextResponse.next();
  }

  if (isInternalAdminPath(pathname)) {
    if (adminHost && rewrittenInternal) {
      return NextResponse.next();
    }
    return rewriteNotFound(request);
  }

  if (!adminHost && isReservedAdminPath(pathname)) {
    return rewriteNotFound(request);
  }

  if (!adminHost || isReservedAdminPath(pathname)) {
    return NextResponse.next();
  }

  const rewrittenPath = adminRewritePath(pathname);
  if (!rewrittenPath) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = rewrittenPath;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(ADMIN_INTERNAL_REWRITE_HEADER, "1");

  return NextResponse.rewrite(url, {
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
