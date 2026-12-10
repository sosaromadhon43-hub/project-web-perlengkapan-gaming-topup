"use client";
import Link from "next/link";
import { rupiah } from "@/lib/data";
import { useProducts } from "@/lib/products";

export default function LandingProducts() {
  const { products, ready } = useProducts();
  const list = products.slice(0, 6);

  if (ready && list.length === 0) {
    return (
      <p className="mt-10 border border-dashed border-line p-10 text-center text-mute">
        Belum ada produk. Produk akan tampil di sini setelah seller menambahkannya.
      </p>
    );
  }

  return (
    <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((p) => {
        const hasVideo = p.media?.some((item) => item.kind === "video") ?? false;
        const stock = Math.max(0, Number(p.stock ?? 0));
        return (
          <article
            key={`${p.sellerEmail}-${p.id}`}
            className="chamfer card-hover group animate-fade-up bg-panel"
          >
            <Link
              href={`/pembeli/produk/${p.id}`}
              className={`relative flex h-44 items-end bg-gradient-to-br ${p.tint} p-4`}
              style={
                p.image
                  ? { backgroundImage: `url(${p.image})`, backgroundSize: "cover", backgroundPosition: "center" }
                  : undefined
              }
            >
              {p.image && <div className="absolute inset-0 bg-black/30" />}
              <span className="relative font-display text-sm font-semibold text-white/90">
                {p.cat}
              </span>
              {hasVideo && (
                <span className="absolute left-3 top-3 bg-void/80 px-2 py-1 text-xs font-bold text-volt">
                  ▶ Video
                </span>
              )}
              {p.tag && (
                <span className="relative ml-auto bg-gold px-2 py-1 text-xs font-bold text-void">
                  {p.tag}
                </span>
              )}
            </Link>
            <div className="p-5">
              <h3 className="font-display text-lg font-semibold leading-snug">
                <Link href={`/pembeli/produk/${p.id}`} className="hover:text-volt">
                  {p.name}
                </Link>
              </h3>
              <p className="mt-3 text-xs">
                {stock === 0 ? (
                  <span className="bg-hot/15 px-2 py-1 font-semibold text-hot">Stok habis</span>
                ) : (
                  <span className="text-mute">Stok: {stock}</span>
                )}
              </p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="font-display text-xl font-bold text-gold">{rupiah(p.price)}</span>
                {stock === 0 ? (
                  <span className="chamfer-sm bg-line px-4 py-2 text-sm font-semibold text-mute">
                    Stok habis
                  </span>
                ) : (
                  <Link
                    href={`/pembeli/produk/${p.id}`}
                    className="chamfer-sm btn-glow bg-line px-4 py-2 text-sm font-semibold group-hover:bg-hot group-hover:text-white"
                  >
                    Beli
                  </Link>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
