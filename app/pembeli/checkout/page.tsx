"use client";
import BackButton from "@/components/BackButton";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PaymentMethodPicker from "@/components/pembeli/PaymentMethodPicker";
import { useSession } from "@/lib/auth";
import { saveBuyerProfile, useBuyerProfile } from "@/lib/buyerProfile";
import { useCart } from "@/lib/cart";
import {
  validateCheckoutFields,
  type CheckoutFieldErrors,
} from "@/lib/checkout-validation";
import { rupiah } from "@/lib/data";
import { createOrder, CheckoutError, type PaymentMethod } from "@/lib/orders";
import { useSellerProfiles } from "@/lib/profiles";
import { SHIPPING_FLAT, shippingForItems, shippingSellerEmails } from "@/lib/shipping";

export default function CheckoutPage() {
  const router = useRouter();
  const { session, ready: sessionReady } = useSession();
  const { items, ready, subtotal, syncNotice } = useCart();
  const { profiles } = useSellerProfiles();
  const { profile, ready: profileReady } = useBuyerProfile();
  const [recipient, setRecipient] = useState(session?.name ?? "");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [saveAddress, setSaveAddress] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("qris");
  const [error, setError] = useState("");
  const [profileWarning, setProfileWarning] = useState("");
  const [createdInvoice, setCreatedInvoice] = useState("");
  const [fieldErrors, setFieldErrors] = useState<CheckoutFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (session) setRecipient((current) => current || session.name);
  }, [session]);

  useEffect(() => {
    if (!profileReady) return;
    setRecipient((current) => current || profile.name);
    setPhone((current) => current || profile.phone);
    setAddress((current) => current || profile.address);
    setCity((current) => current || profile.city);
    setPostalCode((current) => current || profile.postalCode);
  }, [
    profileReady,
    profile.name,
    profile.phone,
    profile.address,
    profile.city,
    profile.postalCode,
  ]);

  useEffect(() => {
    if (!sessionReady || session) return;
    setError("Sesi login berakhir. Silakan masuk kembali untuk melanjutkan checkout.");
    const timer = window.setTimeout(() => {
      router.replace(`/login?next=${encodeURIComponent("/pembeli/checkout")}`);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [sessionReady, session, router]);

  if (!ready || !sessionReady || !profileReady) {
    return <main className="px-5 py-20 text-center text-mute">Memuat checkout...</main>;
  }

  if (!session) {
    return (
      <main className="mx-auto max-w-lg px-5 py-20 text-center">
        <BackButton href="/pembeli/produk" label="Kembali ke katalog" />
        <p role="alert" className="border border-hot/40 bg-hot/10 px-4 py-3 text-sm text-hot">
          {error || "Sesi login berakhir. Silakan masuk kembali untuk melanjutkan checkout."}
        </p>
        <p className="mt-3 text-sm text-mute">Alihkan ke halaman masuk dalam beberapa saat...</p>
        <Link
          href="/login?next=%2Fpembeli%2Fcheckout"
          className="chamfer-sm btn-glow mt-5 inline-block bg-hot px-6 py-3 font-semibold text-white"
        >
          Masuk sekarang
        </Link>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto max-w-lg px-5 py-20 text-center">
        <BackButton href="/pembeli/produk" label="Kembali ke katalog" />
        <p className="text-mute">Keranjang kosong. Pilih produk dulu sebelum checkout.</p>
        <Link
          href="/pembeli/produk"
          className="chamfer-sm btn-glow mt-5 inline-block bg-hot px-6 py-3 font-semibold text-white"
        >
          Lihat produk
        </Link>
      </main>
    );
  }

  const sellers = shippingSellerEmails(items);
  const shipping = shippingForItems(items);
  const total = subtotal + shipping;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setProfileWarning("");
    setFieldErrors({});

    if (createdInvoice) {
      router.push(`/pembeli/pembayaran?inv=${createdInvoice}`);
      return;
    }
    if (!session) {
      setError("Sesi login berakhir. Silakan masuk kembali untuk melanjutkan checkout.");
      router.replace(`/login?next=${encodeURIComponent("/pembeli/checkout")}`);
      return;
    }
    if (city.trim().length > 100 || (postalCode.trim() && !/^\d{5}$/.test(postalCode.trim()))) {
      setError("Periksa kembali kota dan kode pos yang dimasukkan.");
      return;
    }

    const shippingAddress = [address.trim(), city.trim(), postalCode.trim()]
      .filter(Boolean)
      .join(", ");
    const errors = validateCheckoutFields({ recipient, phone, address: shippingAddress });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError("Periksa kembali data pengiriman yang ditandai di bawah ini.");
      return;
    }

    setSubmitting(true);
    try {
      const order = await createOrder({
        items: items.map((i) => ({
          kind: "product",
          productId: i.id,
          sellerEmail: i.sellerEmail,
          name: i.name,
          detail: i.cat,
          qty: i.qty,
          price: i.price,
        })),
        method,
        recipient: recipient.trim(),
        phone: phone.trim(),
        address: shippingAddress,
      });

      if (saveAddress) {
        try {
          await saveBuyerProfile({
            name: recipient.trim(),
            phone: phone.trim(),
            address: address.trim(),
            city: city.trim(),
            postalCode: postalCode.trim(),
          });
        } catch (err) {
          const reason = err instanceof Error ? err.message : "Profil gagal disimpan.";
          setProfileWarning(`Pesanan berhasil dibuat, tetapi alamat profil gagal disimpan: ${reason}`);
          setCreatedInvoice(order.invoice);
          return;
        }
      }

      router.push(`/pembeli/pembayaran?inv=${order.invoice}`);
    } catch (err) {
      if (err instanceof CheckoutError && err.fields) setFieldErrors(err.fields);
      setError(err instanceof Error ? err.message : "Gagal memproses pesanan.");
    } finally {
      setSubmitting(false);
    }
  }

  const field =
    "mt-1.5 w-full border bg-panel px-4 py-3 text-ink focus:border-volt focus:outline-none";
  const fieldClass = (name: keyof CheckoutFieldErrors) =>
    `${field} ${fieldErrors[name] ? "border-hot" : "border-line"}`;
  const fieldError = (name: keyof CheckoutFieldErrors) =>
    fieldErrors[name] ? (
      <span id={`error-${name}`} role="alert" className="mt-1 block text-xs text-hot">
        {fieldErrors[name]}
      </span>
    ) : null;

  return (
    <main className="mx-auto max-w-4xl px-5 py-12">
      <BackButton href="/pembeli/keranjang" label="Kembali ke keranjang" />
      <h1 className="font-display text-3xl font-bold sm:text-4xl">Checkout</h1>

      {syncNotice && (
        <p role="status" className="mt-6 border border-volt/40 bg-volt/10 px-4 py-3 text-sm text-volt">
          {syncNotice}
        </p>
      )}
      {profileWarning && (
        <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-gold">
          <span>{profileWarning}</span>
          <Link href={`/pembeli/pembayaran?inv=${createdInvoice}`} className="font-semibold underline">
            Lanjut ke pembayaran
          </Link>
        </div>
      )}

      <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <label className="block text-sm text-mute">
            Nama penerima
            <input
              required
              minLength={3}
              maxLength={100}
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="Nama lengkap penerima"
              aria-invalid={Boolean(fieldErrors.recipient)}
              aria-describedby={fieldErrors.recipient ? "error-recipient" : undefined}
              className={fieldClass("recipient")}
            />
            {fieldError("recipient")}
          </label>
          <label className="block text-sm text-mute">
            No. HP / WhatsApp
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              aria-invalid={Boolean(fieldErrors.phone)}
              aria-describedby={fieldErrors.phone ? "error-phone" : undefined}
              className={fieldClass("phone")}
            />
            {fieldError("phone")}
          </label>
          <label className="block text-sm text-mute">
            Alamat pengiriman lengkap
            <textarea
              required
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Jalan, nomor rumah, kelurahan, kecamatan"
              aria-invalid={Boolean(fieldErrors.address)}
              aria-describedby={fieldErrors.address ? "error-address" : undefined}
              className={fieldClass("address")}
            />
            {fieldError("address")}
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-mute">
              Kota
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                maxLength={100}
                className="mt-1.5 w-full border border-line bg-panel px-4 py-3 text-ink focus:border-volt focus:outline-none"
              />
            </label>
            <label className="block text-sm text-mute">
              Kode pos
              <input
                inputMode="numeric"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                maxLength={5}
                placeholder="12345"
                className="mt-1.5 w-full border border-line bg-panel px-4 py-3 text-ink focus:border-volt focus:outline-none"
              />
            </label>
          </div>
          <label className="flex items-start gap-3 border border-line bg-panel p-4 text-sm text-mute">
            <input
              type="checkbox"
              checked={saveAddress}
              onChange={(e) => setSaveAddress(e.target.checked)}
              className="mt-1 accent-hot"
            />
            <span>Simpan sebagai alamat utama di profil</span>
          </label>
          <div className="border border-line bg-panel p-5">
            <PaymentMethodPicker value={method} onChange={setMethod} />
          </div>
          {error && (
            <p role="alert" className="border border-hot/40 bg-hot/10 px-4 py-3 text-sm text-hot">
              {error}
            </p>
          )}
        </div>

        <aside className="h-fit border border-line bg-panel p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-bold">Ringkasan pesanan</h2>
          <ul className="mt-4 space-y-2 border-b border-line pb-4 text-sm">
            {items.map((i) => (
              <li key={`${i.sellerEmail}-${i.id}`} className="flex justify-between gap-2">
                <span className="min-w-0 break-words text-mute">
                  {i.qty}x {i.name}
                </span>
                <span>{rupiah(i.qty * i.price)}</span>
              </li>
            ))}
          </ul>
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
              <dt>Total bayar</dt>
              <dd className="text-gold">{rupiah(total)}</dd>
            </div>
          </dl>
          <button
            type="submit"
            disabled={submitting || Boolean(createdInvoice)}
            className="chamfer-sm btn-glow mt-6 w-full bg-hot py-3 font-semibold text-white disabled:opacity-50"
          >
            {submitting
              ? "Membuat transaksi Midtrans..."
              : createdInvoice
              ? "Pesanan telah dibuat"
              : "Buat pesanan"}
          </button>
        </aside>
      </form>
    </main>
  );
}
