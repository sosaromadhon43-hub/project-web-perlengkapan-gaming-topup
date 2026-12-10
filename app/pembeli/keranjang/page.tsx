"use client";
import BackButton from "@/components/BackButton";
import Link from "next/link";
import { useState } from "react";
import { removeFromCart, setQty, useCart, type CartItem } from "@/lib/cart";
import { rupiah } from "@/lib/data";
import { useSellerProfiles } from "@/lib/profiles";
import { SHIPPING_FLAT, shippingForItems, shippingSellerEmails } from "@/lib/shipping";

export default function KeranjangPage() {
  const { items, ready, count, subtotal, clear, syncNotice } = useCart();
  const { profiles } = useSellerProfiles();
  const [notice, setNotice] = useState("");

  if (!ready) return null;

  const sellers = shippingSellerEmails(items);
  const shipping = shippingForItems(items);
  const total = subtotal + shipping;

  const emptyCart = () => {
    if (!window.confirm("Yakin ingin mengosongkan seluruh keranjang?")) return;
    clear();
    setNotice("Keranjang berhasil dikosongkan.");
  };

  const removeItem = (item: CartItem) => {
    if (!window.confirm(`Hapus "${item.name}" dari keranjang?`)) return;
    removeFromCart(item.id);
    setNotice(`${item.name} dihapus dari keranjang.`);
  };

  const changeQty = (item: CartItem, qty: number) => {
    setQty(item.id, qty);
    setNotice(`Jumlah ${item.name} diperbarui.`);
  };

  return (
    <main className="mx-auto max-w-4xl px-5 py-12">
      <BackButton href="/pembeli/produk" label="Lanjut belanja" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Keranjang belanja</h1>
          <p className="mt-1 text-sm text-mute">{count} barang di keranjang</p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={emptyCart}
            className="border border-line bg-panel px-4 py-2 text-xs font-semibold text-mute hover:text-hot"
          >
            Kosongkan keranjang
          </button>
        )}
      </div>

      {(syncNotice || notice) && (
        <div
          role="status"
          className="mt-6 border border-volt/40 bg-volt/10 px-4 py-3 text-sm text-volt"
        >
          {syncNotice}
          {syncNotice && notice ? " " : ""}
          {notice}
        </div>
      )}

      {items.length === 0 ? (
        <div className="mt-12 border border-dashed border-line bg-panel p-12 text-center">
          <p className="text-mute">Keranjang masih kosong.</p>
          <Link
            href="/pembeli/produk"
            className="chamfer-sm btn-glow mt-5 inline-block bg-hot px-6 py-3 text-sm font-semibold text-white"
          >
            Pilih perlengkapan gaming
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {items.map((item) => {
              const stock = Math.max(0, Number(item.stock ?? 0));
              return (
                <div
                  key={`${item.sellerEmail}-${item.id}`}
                  className="flex flex-wrap items-center justify-between gap-4 border border-line bg-panel p-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-16 w-16 rounded object-cover"
                      />
                    ) : (
                      <div className={`h-16 w-16 rounded bg-gradient-to-br ${item.tint}`} />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs text-volt">{item.cat}</p>
                      <h2 className="break-words font-display text-base font-semibold">{item.name}</h2>
                      <p className="text-sm font-bold text-gold">{rupiah(item.price)}</p>
                      <p className="mt-1 text-xs text-mute">Stok: {stock}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Kurangi jumlah"
                      onClick={() => changeQty(item, item.qty - 1)}
                      disabled={item.qty <= 1}
                      className="h-8 w-8 border border-line bg-void font-bold hover:border-volt disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      -
                    </button>
                    <span className="w-7 text-center text-sm font-semibold">{item.qty}</span>
                    <button
                      type="button"
                      aria-label="Tambah jumlah"
                      onClick={() => changeQty(item, item.qty + 1)}
                      disabled={item.qty >= stock}
                      className="h-8 w-8 border border-line bg-void font-bold hover:border-volt disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item)}
                      className="ml-2 text-xs font-semibold text-hot hover:underline"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="h-fit border border-line bg-panel p-6 lg:col-span-5">
            <h2 className="font-display text-lg font-bold">Ringkasan belanja</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-mute">Subtotal</dt>
                <dd>{rupiah(subtotal)}</dd>
              </div>
              {sellers.length > 0 && (
                <div className="space-y-1 border-b border-line pb-3">
                  {sellers.map((email) => (
                    <div key={email} className="flex justify-between gap-3 text-xs text-mute">
                      <dt className="min-w-0 break-all">Ongkir · {profiles[email]?.name || email}</dt>
                      <dd>{rupiah(SHIPPING_FLAT)}</dd>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-mute">Ongkos kirim ({sellers.length} toko)</dt>
                <dd>{rupiah(shipping)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-line pt-3 text-base font-bold">
                <dt>Total</dt>
                <dd className="text-gold">{rupiah(total)}</dd>
              </div>
            </dl>
            <Link
              href="/pembeli/checkout"
              className="chamfer-sm btn-glow mt-6 block bg-hot py-3 text-center font-semibold text-white"
            >
              Lanjut ke checkout
            </Link>
          </aside>
        </div>
      )}
    </main>
  );
}
