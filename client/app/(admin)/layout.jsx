"use client";

import AdminShell from "@/components/layout/AdminShell";
import AdminGuard from "@/components/admin/AdminGuard";

export default function AdminLayout({ children }) {
  return (
    <AdminGuard>
      <AdminShell>{children}</AdminShell>
    </AdminGuard>
  );
}
