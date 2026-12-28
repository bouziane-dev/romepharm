"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/store";
import PageHeader from "@/components/ui/PageHeader";

export default function AdminGuard({ children }) {
  const router = useRouter();
  const { hydrated, sessionChecked, currentUser } = useStore();

  useEffect(() => {
    if (!hydrated || !sessionChecked) return;
    if (!currentUser || currentUser.role !== "admin") {
      router.replace("/login");
    }
  }, [hydrated, sessionChecked, currentUser, router]);

  if (!hydrated || !sessionChecked) return null;

  if (!currentUser || currentUser.role !== "admin") {
    return null;
  }

  return <>{children}</>;
}