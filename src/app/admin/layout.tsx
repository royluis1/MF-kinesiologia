import type { ReactNode } from "react";
import AdminShell from "@/app/admin/AdminShell";
import { requireActiveStaff } from "@/lib/admin-auth";
import styles from "./admin.module.css";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const staff = await requireActiveStaff();

  return (
    <div className={styles.adminRoot}>
      <AdminShell nombre={staff.nombre} rol={staff.rol}>
        {children}
      </AdminShell>
    </div>
  );
}
