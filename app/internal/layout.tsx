import { AdminHostProvider } from "../../lib/store/adminHost";
import { AdminAuthProvider } from "../../lib/store/auth";

export const instant = false;

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AdminHostProvider>
      <AdminAuthProvider>{children}</AdminAuthProvider>
    </AdminHostProvider>
  );
}
