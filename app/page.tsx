import Link from "next/link";
import LandingProducts from "@/components/LandingProducts";
import Navbar from "@/components/Navbar";
import TopUpCard from "@/components/TopUpCard";
import { categories, games } from "@/lib/data";

const why = [
  ["Midtrans Sandbox Non-Tunai", "Pembayaran digital terhubung ke Midtrans Sandbox (QRIS, VA, E-Wallet, Kartu) tanpa uang asli."],
  ["Tersimpan di Database", "Data akun, produk toko, pesanan, dan laporan keuangan tersimpan terstruktur di MySQL."],
  ["Multi-Toko & Role Jelas", "Alur terpisah untuk Pembeli, Seller, dan Admin dengan antarmuka yang nyaman dipakai."],
];

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <section className="hero-bg border-b border-line/60">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-12 lg:py-24">
            <div className="animate-fade-up lg:col-span-7">
              <p className="inline-block border border-volt/40 bg-volt/10 px-3 py-1 font-display text-xs font-semibold tracking-wider text-volt">
                MIDTRANS SANDBOX • NON-TUNAI • MYSQL
              </p>
              <h1 className="mt-5 font-display text-4xl font-bold leading-[1.08] sm:text-6xl">
                Top up game instan &amp; <span className="text-hot">gaming gear</span> pilihan
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-mute sm:text-lg">
                Beli diamonds, VP, dan perlengkapan gaming dari berbagai toko dengan proses cepat, tampilan responsif, dan pembayaran non-tunai Midtrans Sandbox.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#topup" className="chamfer-sm btn-glow bg-hot px-6 py-3.5 font-semibold text-white">Top up sekarang</a>
                <Link href="/pembeli/produk" className="chamfer-sm btn-volt-glow border border-line bg-panel px-6 py-3.5 font-semibold hover:border-volt">Lihat perlengkapan</Link>
              </div>
              <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-line/60 pt-7">
                <div><dt className="text-xs text-mute">Game populer</dt><dd className="mt-1 font-display text-2xl font-bold text-volt">{games.length} Game</dd></div>
                <div><dt className="text-xs text-mute">Kategori gear</dt><dd className="mt-1 font-display text-2xl font-bold text-gold">{categories.length} Kategori</dd></div>
                <div><dt className="text-xs text-mute">Mode bayar</dt><dd className="mt-1 font-display text-2xl font-bold">Sandbox</dd></div>
              </dl>
            </div>
            <div id="topup" className="animate-fade-up lg:col-span-5">
              <TopUpCard />
            </div>
          </div>
        </section>

        <section id="produk" className="mx-auto max-w-6xl px-5 py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-display text-xs font-semibold tracking-wider text-hot">KATALOG TOKO</p>
              <h2 className="mt-1 font-display text-3xl font-bold sm:text-4xl">Perlengkapan gaming</h2>
            </div>
            <Link href="/pembeli/produk" className="text-sm font-semibold text-volt hover:underline">Lihat semua →</Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-2">
            {categories.map((c) => (
              <Link key={c.slug} href={`/pembeli/produk?kategori=${c.slug}`}
                className="chamfer-sm border border-line bg-panel px-4 py-2 text-sm font-medium text-mute hover:border-volt hover:text-volt">
                {c.label}
              </Link>
            ))}
          </div>
          <LandingProducts />
        </section>

        <section id="kenapa" className="border-t border-line/60 bg-panel/40">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className="font-display text-3xl font-bold sm:text-4xl">Kenapa Kelompok 7 Gaming and TopUp Store</h2>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {why.map(([t, d], i) => (
                <div key={t} className="chamfer card-hover border border-line/70 bg-panel p-6">
                  <span className="font-display text-3xl font-bold text-volt/50">0{i + 1}</span>
                  <h3 className="mt-3 font-display text-xl font-semibold">{t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-mute">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/60 py-10 text-center text-sm text-mute">
        <div className="mx-auto max-w-6xl px-5">
          <p className="font-display text-base font-bold text-ink">Kelompok 7 <span className="text-hot">Gaming and TopUp Store</span></p>
          <p className="mt-1">Pembayaran non-tunai Midtrans Sandbox &amp; Database MySQL — bukan uang sungguhan.</p>
        </div>
      </footer>
    </>
  );
}
