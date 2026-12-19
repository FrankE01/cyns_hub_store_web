import { AdminHostProvider } from "../../lib/store/adminHost";
import AdminChrome from "./AdminChrome";

export const instant = false;

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AdminHostProvider>
      <AdminChrome>{children}</AdminChrome>
    </AdminHostProvider>
  );
}
