"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/store";
import PageHeader from "@/components/ui/PageHeader";

export default function AdminGuard({ children }) {
  const router = useRouter();
  const { hydrated, currentUser } = useStore();

  useEffect(() => {
    if (!hydrated) return;
    if (!currentUser || currentUser.role !== "admin") {
      router.replace("/login");
    }
  }, [hydrated, currentUser, router]);

  if (!hydrated) return null;

  if (!currentUser || currentUser.role !== "admin") {
    return null;
  }

  return <>{children}</>;
}