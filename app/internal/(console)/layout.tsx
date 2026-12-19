import AdminChrome from "./AdminChrome";

export const instant = false;

export default function AdminConsoleLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <AdminChrome>{children}</AdminChrome>;
}
