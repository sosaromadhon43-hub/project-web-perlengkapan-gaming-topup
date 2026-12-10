import Link from "next/link";

export default function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="hero-bg grid min-h-screen place-items-center px-5 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 block text-center font-display text-xl font-bold tracking-wide">
          Kelompok 7 <span className="text-hot">Gaming and TopUp Store</span>
        </Link>
        <div className="chamfer bg-gradient-to-br from-volt via-line to-hot p-px">
          <div className="chamfer bg-panel p-6 sm:p-8">
            <h1 className="font-display text-2xl font-bold">{title}</h1>
            <p className="mt-1 text-sm text-mute">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </main>
  );
}
