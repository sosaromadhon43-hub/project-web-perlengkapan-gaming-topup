"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession, type Role } from "@/lib/auth";

const HOME: Record<Role, string> = {
  buyer: "/pembeli",
  seller: "/seller",
  admin: "/admin",
};

export default function RoleGuard({ role, children }: { role: Role; children: React.ReactNode }) {
  const { session, ready } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = ready && session?.role === role;

  useEffect(() => {
    if (!ready) return;
    if (!session) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (session.role !== role) router.replace(HOME[session.role]);
  }, [ready, session, role, router, pathname]);

  if (!allowed) return <div className="grid min-h-screen place-items-center text-mute">Memuat...</div>;
  return <>{children}</>;
}
