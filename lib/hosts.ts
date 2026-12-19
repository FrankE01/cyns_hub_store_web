const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

export const ADMIN_INTERNAL_PREFIX = "/internal";
export const ADMIN_INTERNAL_REWRITE_HEADER = "x-cyns-admin-internal";

export function hostnameFromHostHeader(hostHeader: string): string {
  return hostHeader.split(":")[0]?.trim().toLowerCase() ?? "";
}

export function portFromHostHeader(hostHeader: string): string {
  const parts = hostHeader.split(":");
  return parts.length > 1 ? (parts[1] ?? "") : "";
}

export function isAdminHostHeader(hostHeader: string): boolean {
  const hostname = hostnameFromHostHeader(hostHeader);
  if (!hostname) return false;

  const configured = (process.env.ADMIN_HOSTS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  if (configured.length > 0) {
    return configured.includes(hostname);
  }

  return hostname.startsWith("admin.");
}

export function isLocalHostname(hostname: string): boolean {
  return LOCAL_HOSTS.has(hostname) || hostname.endsWith(".localhost");
}

function originFromHostname(hostname: string, port: string): string {
  const protocol = isLocalHostname(hostname) ? "http" : "https";
  const includePort = Boolean(port) && port !== "80" && port !== "443";
  return `${protocol}://${hostname}${includePort ? `:${port}` : ""}`;
}

export function storefrontOriginFromHost(hostHeader: string): string {
  const hostname = hostnameFromHostHeader(hostHeader);
  const port = portFromHostHeader(hostHeader);
  const storefrontHostname = hostname.replace(/^admin\./, "") || hostname;
  return originFromHostname(storefrontHostname, port);
}

export function adminOriginFromHost(hostHeader: string): string {
  const hostname = hostnameFromHostHeader(hostHeader);
  const port = portFromHostHeader(hostHeader);
  const adminHostname = hostname.startsWith("admin.")
    ? hostname
    : `admin.${hostname}`;
  return originFromHostname(adminHostname, port);
}

export function shouldPassthroughProxyPath(pathname: string): boolean {
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname === "/favicon.ico" ||
    pathname === "/brand-fallback.svg" ||
    pathname === "/health"
  ) {
    return true;
  }

  return /\.[a-zA-Z0-9]+$/.test(pathname);
}

export function isInternalAdminPath(pathname: string): boolean {
  return (
    pathname === ADMIN_INTERNAL_PREFIX ||
    pathname.startsWith(`${ADMIN_INTERNAL_PREFIX}/`)
  );
}

export function isReservedAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function adminRewritePath(pathname: string): string | null {
  if (shouldPassthroughProxyPath(pathname)) {
    return null;
  }

  if (isInternalAdminPath(pathname) || isReservedAdminPath(pathname)) {
    return null;
  }

  return pathname === "/"
    ? ADMIN_INTERNAL_PREFIX
    : `${ADMIN_INTERNAL_PREFIX}${pathname}`;
}
