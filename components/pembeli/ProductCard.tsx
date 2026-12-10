"use client";

import { useState } from "react";
import Link from "next/link";
import { addToCart } from "@/lib/cart";
import { rupiah, type Product } from "@/lib/data";
import { useSellerProfiles } from "@/lib/profiles";

export default function ProductCard({ p }: { p: Product }) {
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const { profiles } = useSellerProfiles();

  const store = p.sellerEmail ? profiles[p.sellerEmail] : null;
  const hasVideo = p.media?.some((item) => item.kind === "video") ?? false;
  const stock = Math.max(0, Number(p.stock ?? 0));
  const soldOut = stock === 0;
  const detailHref = `/pembeli/produk/${p.id}`;
  const storeHref = p.sellerEmail
    ? `/pembeli/produk?toko=${encodeURIComponent(p.sellerEmail)}`
    : "";

  async function add() {
    if (soldOut) {
      setFeedback({ kind: "error", message: "Stok produk ini sudah habis." });
      return;
    }
    setAdding(true);
    setFeedback(null);
    try {
      addToCart(p);
      setFeedback({ kind: "success", message: "Berhasil ditambahkan ke keranjang." });
    } catch (err) {
      console.error("Gagal menambah produk ke keranjang:", err);
      setFeedback({ kind: "error", message: "Gagal menambahkan produk ke keranjang." });
    } finally {
      setAdding(false);
    }
  }

  return (
    <article className="chamfer card-hover group flex animate-fade-up flex-col bg-panel hover:shadow-[0_10px_30px_-10px_rgb(255_61_139/0.45)]">
      <Link
        href={detailHref}
        className={`relative flex h-40 items-end bg-gradient-to-br ${p.tint} p-4`}
        style={
          p.image
            ? { backgroundImage: `url(${p.image})`, backgroundSize: "cover", backgroundPosition: "center" }
            : undefined
        }
      >
        {p.image && <div className="absolute inset-0 bg-black/25" />}
        <span className="relative font-display text-sm font-semibold text-white/90 drop-shadow">
          {p.cat}
        </span>

        {hasVideo && (
          <span className="absolute left-3 top-3 bg-void/80 px-2 py-1 text-xs font-bold text-volt">
            ▶ Video
          </span>
        )}

        {p.tag && (
          <span className="absolute right-3 top-3 bg-gold px-2 py-1 text-xs font-bold text-void">
            {p.tag}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-lg font-semibold leading-snug">
          <Link href={detailHref} className="hover:text-volt">
            {p.name}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-mute">{p.desc}</p>
        <p className="mt-2 text-xs">
          {soldOut ? (
            <span className="bg-hot/15 px-2 py-1 font-semibold text-hot">Stok habis</span>
          ) : (
            <span className="text-mute">Stok: {stock}</span>
          )}
        </p>

        {p.sellerEmail && (
          <Link href={storeHref} className="mt-4 flex items-center gap-2 border-t border-line pt-3 hover:text-volt">
            <div className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-void text-xs font-bold text-hot">
              {store?.logo ? (
                <img src={store.logo} alt="Logo toko" className="h-full w-full object-cover" />
              ) : (
                (store?.name || "T").charAt(0).toUpperCase()
              )}
            </div>
            <span className="text-xs text-mute">{store?.name || "Seller"}</span>
          </Link>
        )}

        {feedback && (
          <p
            role={feedback.kind === "error" ? "alert" : "status"}
            className={`mt-3 text-xs ${feedback.kind === "error" ? "text-hot" : "text-volt"}`}
          >
            {feedback.message}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <span className="font-display text-xl font-bold text-gold">{rupiah(p.price)}</span>

          <button
            type="button"
            onClick={() => void add()}
            disabled={adding || soldOut}
            className="chamfer-sm bg-line px-4 py-2 text-sm font-semibold group-hover:bg-hot group-hover:text-white disabled:opacity-50"
          >
            {soldOut ? "Stok habis" : adding ? "Menambah..." : "Tambah"}
          </button>
        </div>
      </div>
    </article>
  );
}
