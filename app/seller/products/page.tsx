"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import MediaUploader from "@/components/seller/MediaUploader";
import { useSession } from "@/lib/auth";
import {
  categories,
  countProductMedia,
  rupiah,
  tintFor,
  type Product,
  type ProductMedia,
} from "@/lib/data";
import { createProductApi, removeProduct, updateProductApi, useAllProducts } from "@/lib/products";

const emptyForm = {
  name: "",
  slug: categories[0].slug,
  price: "",
  stock: "",
  desc: "",
  tag: "",
};

function formatPriceInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function parsePriceInput(formatted: string): number {
  const digits = formatted.replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

export default function SellerProductsPage() {
  const router = useRouter();
  const { session, ready: sessionReady } = useSession();
  const {
    all: allProducts,
    ready: productsReady,
    error: productsError,
    refresh: refreshProducts,
  } = useAllProducts();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [media, setMedia] = useState<ProductMedia[]>([]);
  const [formError, setFormError] = useState("");
  const [listError, setListError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    if (!sessionReady) return;
    if (!session || session.role !== "seller") {
      router.replace("/login");
    }
  }, [session, sessionReady, router]);

  const productList = session
    ? allProducts.filter((item) => item.sellerEmail === session.email)
    : [];

  const handleBusyChange = useCallback((busy: boolean) => setUploading(busy), []);

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setMedia([]);
    setFormError("");
    setUploading(false);
  };

  const saveProduct = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!session || session.role !== "seller") return;

    const numericPrice = parsePriceInput(form.price);
    const stockText = form.stock.trim();
    const numericStock = Number(stockText);
    setFormError("");
    setStatusMessage("");

    if (!form.name.trim() || !form.desc.trim() || numericPrice <= 0) {
      setFormError("Lengkapi nama, harga, dan deskripsi produk dengan benar.");
      return;
    }
    if (!/^\d+$/.test(stockText) || !Number.isSafeInteger(numericStock) || numericStock < 0 || numericStock > 100000) {
      setFormError("Stok harus bilangan bulat antara 0 sampai 100000.");
      return;
    }
    if (editingId === null && !media.some((item) => item.kind === "image")) {
      setFormError("Produk baru wajib memiliki minimal 1 foto.");
      return;
    }

    const category = categories.find((item) => item.slug === form.slug);
    if (!category) return;

    setSaving(true);
    try {
      if (editingId !== null) {
        await updateProductApi(editingId, {
          sellerEmail: session.email,
          name: form.name.trim(),
          slug: category.slug,
          cat: category.label,
          price: numericPrice,
          stock: numericStock,
          desc: form.desc.trim(),
          tag: form.tag.trim(),
          media,
        });
        setStatusMessage("Perubahan produk berhasil disimpan ke database.");
      } else {
        await createProductApi({
          slug: category.slug,
          cat: category.label,
          name: form.name.trim(),
          price: numericPrice,
          desc: form.desc.trim(),
          tag: form.tag.trim(),
          tint: tintFor(category.slug),
          media,
        });
        setStatusMessage("Produk baru berhasil disimpan ke database.");
      }
      closeForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan produk ke database.");
    } finally {
      setSaving(false);
    }
  };

  const editProduct = (product: Product) => {
    if (!session || product.sellerEmail !== session.email) return;
    setEditingId(product.id);
    setForm({
      name: product.name,
      slug: product.slug,
      price: formatPriceInput(String(product.price)),
      stock: String(product.stock ?? 0),
      desc: product.desc,
      tag: product.tag,
    });
    setMedia(
      product.media?.length
        ? product.media
        : product.image
        ? [{ kind: "image", url: product.image }]
        : []
    );
    setFormError("");
    setStatusMessage("");
    setShowForm(true);
  };

  const deleteProduct = async (id: number) => {
    if (!session) return;
    if (!window.confirm("Apakah kamu yakin ingin menghapus produk ini dari database?")) return;

    setListError("");
    setStatusMessage("");
    setDeletingId(id);
    try {
      await removeProduct(id);
      setStatusMessage("Produk berhasil dihapus dari database.");
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Gagal menghapus produk dari database.");
    } finally {
      setDeletingId(null);
    }
  };

  const openCreateForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setMedia([]);
    setFormError("");
    setStatusMessage("");
    setShowForm(true);
  };

  if (!sessionReady || !productsReady || !session || session.role !== "seller") {
    return (
      <div className="grid min-h-screen place-items-center text-mute">
        Memuat produk...
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-void p-5 text-ink md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-hot">SELLER MANAGEMENT</p>
          <h1 className="mt-2 font-display text-3xl font-bold">Produk Saya</h1>
          <p className="mt-2 text-sm text-mute">
            Kelola produk tokomu. Semua perubahan tersimpan langsung ke database.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="chamfer-sm btn-glow rounded-lg bg-hot px-5 py-3 font-semibold text-white"
        >
          + Tambah Produk
        </button>
      </div>

      {statusMessage && (
        <div className="mt-6 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {statusMessage}
        </div>
      )}
      {(listError || productsError) && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <span>{listError || productsError}</span>
          {productsError && (
            <button
              type="button"
              onClick={() => void refreshProducts()}
              className="rounded-lg border border-red-400/40 px-3 py-1 text-xs font-semibold"
            >
              Coba lagi
            </button>
          )}
        </div>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="card-hover rounded-xl border border-line bg-panel p-5">
          <p className="text-sm text-mute">Total Produk Saya</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-volt">{productList.length}</h2>
        </div>
        <div className="card-hover rounded-xl border border-line bg-panel p-5">
          <p className="text-sm text-mute">Kategori Tersedia</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-gold">{categories.length}</h2>
        </div>
      </div>

      {showForm && (
        <div className="mt-8 animate-fade-up rounded-xl border border-volt/40 bg-panel p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">
              {editingId !== null ? "Edit Produk" : "Tambah Produk Baru"}
            </h2>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-line px-3 py-1.5 text-xs text-mute hover:text-ink"
            >
              ✕ Tutup
            </button>
          </div>

          <form onSubmit={saveProduct} className="mt-6 space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="text-sm text-mute">Nama Produk</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Keychron K2 Pro Mechanical"
                  className="mt-2 w-full rounded-lg border border-line bg-void px-4 py-3 outline-none focus:border-volt"
                  required
                />
              </div>

              <div>
                <label className="text-sm text-mute">Kategori</label>
                <select
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  className="mt-2 w-full rounded-lg border border-line bg-void px-4 py-3 outline-none focus:border-volt"
                >
                  {categories.map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              <div>
                <label className="text-sm text-mute">Harga Produk (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.price}
                  onChange={(e) =>
                    setForm({ ...form, price: formatPriceInput(e.target.value) })
                  }
                  placeholder="Contoh: 450.000"
                  className="mt-2 w-full rounded-lg border border-line bg-void px-4 py-3 outline-none focus:border-volt"
                  required
                />
              </div>

              <div>
                <label className="text-sm text-mute">Stok</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100000}
                  step={1}
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  placeholder="Contoh: 25"
                  className="mt-2 w-full rounded-lg border border-line bg-void px-4 py-3 outline-none focus:border-volt"
                  required
                />
              </div>

              <div>
                <label className="text-sm text-mute">Label / Badge (Opsional)</label>
                <input
                  type="text"
                  value={form.tag}
                  onChange={(e) => setForm({ ...form, tag: e.target.value })}
                  placeholder="Contoh: Baru, Terlaris, Promo"
                  className="mt-2 w-full rounded-lg border border-line bg-void px-4 py-3 outline-none focus:border-volt"
                />
              </div>
            </div>

            <div>
              <label className="text-sm text-mute">Foto & Video Produk</label>
              <MediaUploader
                media={media}
                setMedia={setMedia}
                onBusyChange={handleBusyChange}
              />
            </div>

            <div>
              <label className="text-sm text-mute">Deskripsi Produk</label>
              <textarea
                value={form.desc}
                onChange={(e) => setForm({ ...form, desc: e.target.value })}
                placeholder="Jelaskan spesifikasi dan keunggulan produk..."
                rows={4}
                className="mt-2 w-full rounded-lg border border-line bg-void px-4 py-3 outline-none focus:border-volt"
                required
              />
            </div>

            {formError && <p className="text-sm font-medium text-hot">{formError}</p>}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving || uploading}
                className="chamfer-sm btn-glow rounded-lg bg-hot px-6 py-3 font-semibold text-white disabled:opacity-50"
              >
                {saving
                  ? "Menyimpan..."
                  : editingId !== null
                  ? "Simpan Perubahan"
                  : "Simpan Produk"}
              </button>

              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border border-line px-6 py-3 font-semibold hover:bg-line"
              >
                Batal
              </button>
            </div>
          </form>
        </div>
      )}

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Daftar Produk</h2>
          <span className="text-sm text-mute">{productList.length} produk</span>
        </div>

        {productList.length === 0 ? (
          <div className="mt-5 rounded-xl border border-line bg-panel p-10 text-center">
            <p className="text-mute">Belum ada produk di database. Tambahkan produk baru untuk mulai berjualan.</p>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-panel text-mute">
                <tr>
                  <th className="p-4">Produk</th>
                  <th className="p-4">Kategori</th>
                  <th className="p-4">Harga</th>
                  <th className="p-4">Stok</th>
                  <th className="p-4">Label</th>
                  <th className="p-4">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {productList.map((product) => (
                  <tr key={product.id} className="border-t border-line bg-void hover:bg-panel/60">
                    <td className="p-4">
                      <div className="flex items-start gap-3">
                        {product.image ? (
                          <img
                            src={product.image}
                            alt={product.name}
                            className="h-16 w-16 rounded-md border border-line object-cover"
                          />
                        ) : (
                          <div
                            className={`h-16 w-16 shrink-0 rounded-md bg-gradient-to-br ${product.tint}`}
                          />
                        )}
                        <div>
                          <p className="font-semibold">
                            {product.name}
                            {product.hidden && (
                              <span className="ml-2 rounded bg-red-500/15 px-2 py-0.5 text-xs font-normal text-red-400">
                                Disembunyikan admin
                              </span>
                            )}
                          </p>
                          <p className="mt-1 text-xs text-mute">
                            {countProductMedia(product).photos} foto •{" "}
                            {countProductMedia(product).videos} video
                          </p>
                          <p className="mt-1 line-clamp-2 text-xs text-mute">{product.desc}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-mute">{product.cat}</td>
                    <td className="p-4 font-semibold text-gold">{rupiah(product.price)}</td>
                    <td className="p-4">{product.stock ?? 0}</td>
                    <td className="p-4 text-volt">{product.tag || "-"}</td>
                    <td className="p-4">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => editProduct(product)}
                          className="rounded-md bg-blue-500/15 px-3 py-2 text-blue-400 hover:bg-blue-500/25"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === product.id}
                          onClick={() => deleteProduct(product.id)}
                          className="rounded-md bg-red-500/15 px-3 py-2 text-red-400 hover:bg-red-500/25 disabled:opacity-50"
                        >
                          {deletingId === product.id ? "Menghapus..." : "Hapus"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}