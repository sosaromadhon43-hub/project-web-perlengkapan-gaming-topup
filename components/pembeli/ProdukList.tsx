"use client";
import BackButton from "@/components/BackButton";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import ProductCard from "@/components/pembeli/ProductCard";
import { categories } from "@/lib/data";
import { useProducts } from "@/lib/products";
import { useSellerProfiles } from "@/lib/profiles";

export default function ProdukList() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const kategori = searchParams.get("kategori") ?? "semua";
  const selectedStore = searchParams.get("toko") ?? "semua";

  const { products: allProducts, ready: productsReady } = useProducts();
  const { profiles, ready: profilesReady } = useSellerProfiles();

  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"default" | "murah" | "mahal">("default");

  const active = categories.find((c) => c.slug === kategori);

  const categoryProducts = active
    ? allProducts.filter((p) => p.slug === active.slug)
    : allProducts;
  const stores = Array.from(
    new Set(categoryProducts.map((p) => p.sellerEmail).filter((x): x is string => Boolean(x)))
  );
  const storeMismatch = selectedStore !== "semua" && !stores.includes(selectedStore);

  let list = allProducts.filter((p) => {
    const matchCategory = !active || p.slug === active.slug;
    const matchStore = selectedStore === "semua" || p.sellerEmail === selectedStore;
    const matchSearch = p.name.toLowerCase().includes(q.toLowerCase());
    return matchCategory && matchStore && matchSearch;
  });

  if (sort === "murah") {
    list = [...list].sort((a, b) => a.price - b.price);
  }
  if (sort === "mahal") {
    list = [...list].sort((a, b) => b.price - a.price);
  }

  const changeStore = (email: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (email === "semua") {
      params.delete("toko");
    } else {
      params.set("toko", email);
    }
    const query = params.toString();
    router.push(query ? `/pembeli/produk?${query}` : "/pembeli/produk");
  };

  const hrefForCategory = (slug: string) => {
    const params = new URLSearchParams();
    if (slug !== "semua") params.set("kategori", slug);
    if (selectedStore !== "semua") params.set("toko", selectedStore);
    const query = params.toString();
    return query ? `/pembeli/produk?${query}` : "/pembeli/produk";
  };

  const resetFilters = () => router.push("/pembeli/produk");

  const pill = (on: boolean) =>
    `chamfer-sm px-4 py-2 text-sm font-semibold ${
      on ? "bg-hot text-white" : "border border-line bg-panel text-mute hover:text-ink"
    }`;

  if (!productsReady || !profilesReady) {
    return <p className="px-5 py-20 text-center text-mute">Memuat produk...</p>;
  }

  const selectedProfile = selectedStore !== "semua" ? profiles[selectedStore] : null;

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <BackButton href="/pembeli" label="Kembali ke beranda" />

      <h1 className="font-display text-3xl font-bold sm:text-4xl">
        {active ? active.label : "Semua perlengkapan gaming"}
      </h1>
      <p className="mt-2 text-sm text-mute">Temukan perlengkapan gaming dari berbagai toko.</p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link href={hrefForCategory("semua")} className={pill(!active)}>
          Semua
        </Link>
        {categories.map((c) => (
          <Link
            key={c.slug}
            href={hrefForCategory(c.slug)}
            className={pill(active?.slug === c.slug)}
          >
            {c.label}
          </Link>
        ))}
      </div>

      <div className="mt-7 max-w-md">
        <label className="text-sm font-semibold text-mute">Pilih Toko</label>
        <select
          value={storeMismatch ? "semua" : selectedStore}
          onChange={(e) => changeStore(e.target.value)}
          className="mt-2 w-full border border-line bg-void px-4 py-3 text-ink outline-none focus:border-volt"
        >
          <option value="semua">Semua Toko</option>
          {stores.map((email) => (
            <option key={email} value={email}>
              {profiles[email]?.name || email}
            </option>
          ))}
        </select>

        {selectedStore !== "semua" && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-mute">
              Filter toko: {profiles[selectedStore]?.name || selectedStore}
            </span>
            <button
              type="button"
              onClick={() => changeStore("semua")}
              className="chamfer-sm border border-line bg-panel px-3 py-1 text-xs font-semibold text-volt hover:border-volt"
            >
              Hapus filter toko ×
            </button>
          </div>
        )}
      </div>

      {storeMismatch && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-hot/40 bg-hot/10 p-4">
          <p className="text-sm text-hot">
            Toko yang dipilih tidak memiliki produk pada kategori ini.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="chamfer-sm bg-hot px-4 py-2 text-sm font-semibold text-white"
          >
            Reset filter
          </button>
        </div>
      )}

      {selectedStore !== "semua" && (
        <section className="mt-6 rounded-xl border border-line bg-panel p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-void text-2xl font-bold text-hot">
              {selectedProfile?.logo ? (
                <img src={selectedProfile.logo} alt="Logo toko" className="h-full w-full object-cover" />
              ) : (
                (selectedProfile?.name || "T").charAt(0).toUpperCase()
              )}
            </div>
            <div>
              <h2 className="font-display text-xl font-bold">{selectedProfile?.name || "Nama Toko"}</h2>
              <p className="mt-1 text-sm text-mute">
                {selectedProfile?.description || "Belum ada deskripsi toko."}
              </p>
              <p className="mt-2 text-xs text-mute">{selectedStore}</p>
            </div>
          </div>
        </section>
      )}

      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari produk"
          aria-label="Cari produk"
          className="w-full border border-line bg-void px-4 py-3 text-ink placeholder:text-mute/60 focus:border-volt focus:outline-none sm:max-w-xs"
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
          aria-label="Urutkan"
          className="border border-line bg-void px-4 py-3 text-ink focus:border-volt focus:outline-none"
        >
          <option value="default">Urutan awal</option>
          <option value="murah">Harga terendah</option>
          <option value="mahal">Harga tertinggi</option>
        </select>
      </div>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="font-display text-xl font-bold">Daftar Produk</h2>
        <span className="text-sm text-mute">{list.length} produk</span>
      </div>

      {list.length === 0 ? (
        <p className="mt-16 text-center text-mute">
          {allProducts.length === 0
            ? "Belum ada produk. Produk akan muncul setelah seller menambahkannya."
            : "Tidak ada produk yang cocok."}
        </p>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <ProductCard key={`${p.sellerEmail}-${p.id}`} p={p} />
          ))}
        </div>
      )}
    </main>
  );
}
