import { redirect } from "next/navigation";

export default function AdminPurchasesRedirect() {
  redirect("/admin/products");
}
