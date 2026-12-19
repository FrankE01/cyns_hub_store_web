"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useAdminHost } from "../../lib/store/adminHost";

type StorefrontLinkProps = ComponentProps<typeof Link>;

export default function StorefrontLink({ href, ...props }: StorefrontLinkProps) {
  const { toStorefrontHref } = useAdminHost();
  const resolvedHref =
    typeof href === "string" ? toStorefrontHref(href) : href;

  return <Link href={resolvedHref} {...props} />;
}
