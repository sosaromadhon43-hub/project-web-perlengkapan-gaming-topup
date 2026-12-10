import Link from "next/link";
import LandingProducts from "@/components/LandingProducts";
import TopUpCard from "@/components/TopUpCard";
import { categories } from "@/lib/data";

export default function PembeliHome() {
  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <div className="grid items-start gap-10 lg:grid-cols-12">
        <div className="animate-fade-up lg:col-span-7">
          <p className="font-display text-xs font-semibold tracking-wider text-volt">AREA PEMBELI</p>
          <h1 className="mt-2 font-display text-3xl font-bold sm:text-5xl">
            Siap push rank atau upgrade gear?
          </h1>
          <p className="mt-3 text-mute">
            Top up instan ke akun game atau pilih perlengkapan gaming dari toko terdaftar dengan pembayaran non-tunai Midtrans Sandbox.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/pembeli/produk" className="chamfer-sm btn-glow bg-hot px-5 py-3 text-sm font-semibold text-white">
              Jelajahi semua produk
            </Link>
            <Link href="/pembeli/pesanan" className="chamfer-sm border border-line bg-panel px-5 py-3 text-sm font-semibold hover:border-volt">
              Riwayat pesanan
            </Link>
            <Link href="/pembeli/profil" className="chamfer-sm border border-line bg-panel px-5 py-3 text-sm font-semibold hover:border-volt">
              Profil saya
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-2">
            {categories.map((c) => (
              <Link
                key={c.slug}
                href={`/pembeli/produk?kategori=${c.slug}`}
                className="chamfer-sm border border-line bg-panel px-4 py-2 text-sm text-mute hover:border-volt hover:text-volt"
              >
                {c.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="animate-fade-up lg:col-span-5">
          <TopUpCard />
        </div>
      </div>

      <section className="mt-16">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">Produk terbaru</h2>
          <Link href="/pembeli/produk" className="text-sm font-semibold text-volt hover:underline">
            Lihat semua →
          </Link>
        </div>
        <LandingProducts />
      </section>
    </main>
  );
}
