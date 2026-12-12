import { redirect } from "next/navigation";
import { requireActiveStaff } from "@/lib/admin-auth";

export default async function AdminIndexPage() {
  await requireActiveStaff();
  redirect("/admin/pacientes");
}
