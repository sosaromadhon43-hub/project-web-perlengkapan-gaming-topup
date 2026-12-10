"use client";
import { useMemo, useState } from "react";
import PageHead from "@/components/admin/PageHead";
import TablePagination from "@/components/admin/TablePagination";
import { countProductMedia, rupiah } from "@/lib/data";
import { removeProduct, setProductHidden, useAllProducts } from "@/lib/products";
import { useSellerProfiles } from "@/lib/profiles";

export default function AdminProductsPage() {
  const { all: products, ready, refresh, error: loadError } = useAllProducts();
  const { profiles } = useSellerProfiles();
  const [busy, setBusy] = useState<{ id: number; action: "visibility" | "delete" } | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      [p.name, p.cat, p.sellerEmail ?? "", profiles[p.sellerEmail ?? ""]?.name ?? ""].some((value) =>
        value.toLowerCase().includes(q)
      )
    );
  }, [products, profiles, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 10));
  const safePage = Math.min(page, pageCount);
  const shown = filtered.slice((safePage - 1) * 10, safePage * 10);

  async function toggleHidden(id: number, hidden: boolean | undefined) {
    setError("");
    setSuccess("");
    setBusy({ id, action: "visibility" });
    try {
      await setProductHidden(id, !hidden);
      setSuccess(!hidden ? "Produk berhasil disembunyikan." : "Produk berhasil ditampilkan.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah visibilitas produk.");
    } finally {
      setBusy(null);
    }
  }

  async function remove(id: number) {
    if (!window.confirm("Hapus produk ini beserta media dan filenya? Tindakan ini tidak dapat dibatalkan.")) {
      return;
    }
    setError("");
    setSuccess("");
    setBusy({ id, action: "delete" });
    try {
      await removeProduct(id);
      setSuccess("Produk berhasil dihapus dari database.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus produk dari database.");
    } finally {
      setBusy(null);
    }
  }

  if (!ready) return <p className="py-16 text-center text-mute">Memuat produk...</p>;

  return (
    <div className="animate-fade-up">
      <PageHead title="Produk" desc="Moderasi seluruh produk dari seller di database." />

      {success && (
        <p role="status" className="mt-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {success}
        </p>
      )}
      {(error || loadError) && (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <span>{error || loadError}</span>
          {loadError && !error && (
            <button type="button" onClick={() => void refresh()} className="border border-red-500/50 px-3 py-1 text-xs font-semibold">
              Coba lagi
            </button>
          )}
        </div>
      )}

      <label className="mt-6 block max-w-sm text-xs font-semibold text-mute">
        Cari produk
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Nama, kategori, atau seller"
          className="mt-1.5 w-full rounded-lg border border-line bg-panel px-3.5 py-2.5 text-sm text-ink placeholder:text-mute focus:border-volt focus:outline-none"
        />
      </label>

      <div className="mt-6 overflow-x-auto rounded-xl border border-line bg-panel">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line text-mute">
            <tr>
              <th className="p-4">Produk</th>
              <th className="p-4">Toko / Seller</th>
              <th className="p-4">Harga</th>
              <th className="p-4">Visibilitas</th>
              <th className="p-4">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const counts = countProductMedia(p);
              return (
                <tr key={p.id} className="border-b border-line/50">
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      {p.image ? (
                        <img
                          src={p.image}
                          alt={`Sampul ${p.name}`}
                          className="h-14 w-14 shrink-0 rounded-md border border-line object-cover"
                        />
                      ) : (
                        <div className={`h-14 w-14 shrink-0 rounded-md bg-gradient-to-br ${p.tint}`} />
                      )}
                      <div>
                        <p className="font-semibold">{p.name}</p>
                        <p className="text-xs text-mute">
                          {p.cat} • {counts.photos} foto • {counts.videos} video
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-mute">
                    <p>{p.sellerEmail ? profiles[p.sellerEmail]?.name || p.sellerEmail : "-"}</p>
                    <p className="text-xs">{p.sellerEmail}</p>
                  </td>
                  <td className="p-4 font-semibold text-gold">{rupiah(p.price)}</td>
                  <td className="p-4">
                    <span
                      className={`rounded px-2.5 py-1 text-xs font-semibold ${
                        p.hidden ? "bg-red-500/15 text-red-400" : "bg-volt/15 text-volt"
                      }`}
                    >
                      {p.hidden ? "Tersembunyi" : "Tampil"}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy?.id === p.id}
                        onClick={() => void toggleHidden(p.id, p.hidden)}
                        className="rounded-lg border border-line bg-void px-3 py-1.5 text-xs font-semibold hover:border-volt disabled:opacity-50"
                      >
                        {busy?.id === p.id && busy.action === "visibility"
                          ? "Memproses..."
                          : p.hidden
                            ? "Tampilkan"
                            : "Sembunyikan"}
                      </button>
                      <button
                        type="button"
                        disabled={busy?.id === p.id}
                        onClick={() => void remove(p.id)}
                        className="rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/25 disabled:opacity-50"
                      >
                        {busy?.id === p.id && busy.action === "delete" ? "Menghapus..." : "Hapus"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-mute">
                  Tidak ada produk yang cocok dengan pencarian.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <TablePagination
        page={safePage}
        pageCount={pageCount}
        total={filtered.length}
        onChange={setPage}
      />
    </div>
  );
}
