import { ADMIN_INTERNAL_PREFIX } from "./hosts";

export function publicAdminPath(pathname: string): string {
  if (pathname === ADMIN_INTERNAL_PREFIX) {
    return "/";
  }

  if (pathname.startsWith(`${ADMIN_INTERNAL_PREFIX}/`)) {
    return pathname.slice(ADMIN_INTERNAL_PREFIX.length);
  }

  return pathname;
}

export function isAdminLoginPath(pathname: string): boolean {
  return publicAdminPath(pathname) === "/login";
}

export function toStorefrontHref(path: string, storefrontOrigin: string): string {
  if (!storefrontOrigin) return path;
  if (!path.startsWith("/")) return path;
  return `${storefrontOrigin}${path}`;
}
