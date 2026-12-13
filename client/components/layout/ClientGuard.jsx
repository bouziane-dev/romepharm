"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/store";

export default function ClientGuard({ children }) {
  const router = useRouter();
  const { hydrated, sessionChecked, currentUser } = useStore();

  useEffect(() => {
    if (!hydrated || !sessionChecked) return;
    if (!currentUser) {
      router.replace("/login");
    } else if (currentUser.role === "admin") {
      router.replace("/admin");
    }
  }, [hydrated, sessionChecked, currentUser, router]);

  if (!hydrated || !sessionChecked) return null;

  if (!currentUser || currentUser.role === "admin") {
    return null;
  }

  return <>{children}</>;
}
