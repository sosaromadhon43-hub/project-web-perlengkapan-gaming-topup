import { redirect } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import RoleGuard from "@/components/RoleGuard";
import { getServerSession } from "@/lib/server-auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerSession().catch(() => null);
  if (!user) redirect("/login?next=%2Fadmin");
  if (user.role !== "admin") redirect("/pembeli");

  return (
    <RoleGuard role="admin">
      <AdminShell>{children}</AdminShell>
    </RoleGuard>
  );
}
