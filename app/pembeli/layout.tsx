import { redirect } from "next/navigation";
import BuyerNavbar from "@/components/pembeli/BuyerNavbar";
import RoleGuard from "@/components/RoleGuard";
import { getServerSession } from "@/lib/server-auth";

export default async function PembeliLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerSession().catch(() => null);
  if (!user) redirect("/login?next=%2Fpembeli");
  if (user.role !== "buyer") redirect(`/${user.role}`);

  return (
    <RoleGuard role="buyer">
      <div className="min-h-screen bg-void text-ink">
        <BuyerNavbar />
        {children}
      </div>
    </RoleGuard>
  );
}
