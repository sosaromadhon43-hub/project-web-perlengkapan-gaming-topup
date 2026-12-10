import { redirect } from "next/navigation";
import RoleGuard from "@/components/RoleGuard";
import SellerShell from "@/components/seller/SellerShell";
import { getServerSession } from "@/lib/server-auth";

export default async function SellerLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerSession().catch(() => null);
  if (!user) redirect("/login?next=%2Fseller");
  if (user.role !== "seller") redirect("/pembeli");

  return (
    <RoleGuard role="seller">
      <SellerShell>{children}</SellerShell>
    </RoleGuard>
  );
}
