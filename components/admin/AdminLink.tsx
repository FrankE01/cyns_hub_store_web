"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

type AdminLinkProps = ComponentProps<typeof Link>;

export default function AdminLink({ href, ...props }: AdminLinkProps) {
  return <Link href={href} {...props} />;
}
