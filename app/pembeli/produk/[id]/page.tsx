"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import BackButton from "@/components/BackButton";
import ProductGallery from "@/components/pembeli/ProductGallery";
import { addToCart } from "@/lib/cart";
import { categories, rupiah, type Product } from "@/lib/data";
import { useSellerProfiles } from "@/lib/profiles";

type LoadState = "loading" | "ready" | "missing" | "error";
type Feedback = { kind: "success" | "error"; message: string };

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { profiles } = useSellerProfiles();

  const [product, setProduct] = useState<Product | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      setState("loading");
      setError("");
      try {
        const res = await fetch(`/api/products/${encodeURIComponent(id)}`, { cache: "no-store" });
        if (res.status === 404) {
          if (active) {
            setProduct(null);
            setState("missing");
          }
          return;
        }
        const data = (await res.json().catch(() => ({}))) as { product?: Product; error?: string };
        if (!res.ok || !data.product) {
          if (active) {
            setError(data.error || "Gagal memuat detail produk.");
            setState("error");
          }
          return;
        }
        if (active) {
          setProduct(data.product);
          setState("ready");
        }
      } catch (err) {
        console.error("Gagal memuat detail produk:", err);
        if (active) {
          setError("Gagal memuat detail produk.");
          setState("error");
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [id]);

  async function add() {
    if (!product) return;
    if (Math.max(0, Number(product.stock ?? 0)) === 0) {
      setFeedback({ kind: "error", message: "Stok produk ini sudah habis." });
      return;
    }
    setAdding(true);
    setFeedback(null);
    try {
      addToCart(product);
      setFeedback({ kind: "success", message: "Berhasil ditambahkan ke keranjang." });
    } catch (err) {
      console.error("Gagal menambah produk ke keranjang:", err);
      setFeedback({ kind: "error", message: "Gagal menambahkan produk ke keranjang." });
    } finally {
      setAdding(false);
    }
  }

  if (state === "loading") {
    return <main className="mx-auto max-w-6xl px-5 py-20 text-center text-mute">Memuat detail produk...</main>;
  }

  if (state === "missing") {
    return (
      <main className="mx-auto max-w-3xl px-5 py-20">
        <BackButton href="/pembeli/produk" label="Kembali ke daftar produk" />
        <div className="chamfer bg-panel p-10 text-center">
          <h1 className="font-display text-2xl font-bold">Produk tidak ditemukan</h1>
          <p className="mt-3 text-sm text-mute">
            Produk mungkin sudah dihapus atau tidak tersedia untuk pembeli.
          </p>
          <Link
            href="/pembeli/produk"
            className="chamfer-sm btn-glow mt-6 inline-block bg-hot px-5 py-3 text-sm font-semibold text-white"
          >
            Lihat produk lainnya
          </Link>
        </div>
      </main>
    );
  }

  if (state === "error" || !product) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-20">
        <BackButton href="/pembeli/produk" label="Kembali ke daftar produk" />
        <div className="chamfer border border-hot/40 bg-hot/10 p-10 text-center">
          <h1 className="font-display text-2xl font-bold">Gagal memuat produk</h1>
          <p className="mt-3 text-sm text-hot">{error || "Silakan coba kembali beberapa saat lagi."}</p>
          <Link
            href="/pembeli/produk"
            className="chamfer-sm mt-6 inline-block border border-line bg-panel px-5 py-3 text-sm font-semibold text-ink hover:border-volt"
          >
            Kembali ke daftar produk
          </Link>
        </div>
      </main>
    );
  }

  const p = product;
  const stock = Math.max(0, Number(p.stock ?? 0));
  const soldOut = stock === 0;
  const categoryLabel = categories.find((c) => c.slug === p.slug)?.label ?? p.cat;
  const store = p.sellerEmail ? profiles[p.sellerEmail] : null;
  const storeHref = p.sellerEmail
    ? `/pembeli/produk?toko=${encodeURIComponent(p.sellerEmail)}`
    : "";

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <BackButton href="/pembeli/produk" label="Kembali ke daftar produk" />

      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <ProductGallery
          name={p.name}
          tint={p.tint}
          image={p.image}
          media={p.media}
          categoryLabel={categoryLabel}
          tag={p.tag}
        />

        <div className="space-y-6">
          <section className="chamfer bg-panel p-6 sm:p-8">
            <h1 className="font-display text-3xl font-bold leading-snug sm:text-4xl">{p.name}</h1>
            <p className="mt-4 font-display text-3xl font-bold text-gold">{rupiah(p.price)}</p>
            <p className="mt-2 text-sm">
              {soldOut ? (
                <span className="bg-hot/15 px-2 py-1 font-semibold text-hot">Stok habis</span>
              ) : (
                <span className="text-mute">Stok: {stock}</span>
              )}
            </p>

            <div className="mt-6 border-t border-line pt-5">
              <h2 className="font-display text-lg font-semibold">Deskripsi produk</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-mute">
                {p.desc || "Belum ada deskripsi produk."}
              </p>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void add()}
                disabled={adding || soldOut}
                className="chamfer-sm btn-glow bg-hot px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {soldOut ? "Stok habis" : adding ? "Menambahkan..." : "Tambah ke keranjang"}
              </button>
              <Link
                href="/pembeli/keranjang"
                className="chamfer-sm border border-line bg-void px-5 py-3 text-sm font-semibold text-ink hover:border-volt"
              >
                Lihat keranjang
              </Link>
            </div>

            {feedback && (
              <p
                role={feedback.kind === "error" ? "alert" : "status"}
                className={`mt-3 text-sm ${feedback.kind === "error" ? "text-hot" : "text-volt"}`}
              >
                {feedback.message}
              </p>
            )}
          </section>

          {p.sellerEmail && (
            <section className="chamfer bg-panel p-6">
              <h2 className="font-display text-lg font-semibold">Toko</h2>
              <div className="mt-4 flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-void text-xl font-bold text-hot">
                  {store?.logo ? (
                    <img src={store.logo} alt="Logo toko" className="h-full w-full object-cover" />
                  ) : (
                    (store?.name || "T").charAt(0).toUpperCase()
                  )}
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold">{store?.name || "Seller"}</h3>
                  <p className="mt-1 text-sm text-mute">
                    {store?.description || "Belum ada deskripsi toko."}
                  </p>
                </div>
              </div>
              <Link
                href={storeHref}
                className="chamfer-sm mt-5 inline-block border border-line bg-void px-4 py-2 text-sm font-semibold text-volt hover:border-volt"
              >
                Lihat semua produk toko ini →
              </Link>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
