"use client";

import AppShell from "@/components/layout/AppShell";
import ClientGuard from "@/components/layout/ClientGuard";

export default function ClientLayout({ children }) {
  return (
    <ClientGuard>
      <AppShell>{children}</AppShell>
    </ClientGuard>
  );
}
