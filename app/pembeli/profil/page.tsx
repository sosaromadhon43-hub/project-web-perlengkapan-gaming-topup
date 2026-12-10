"use client";
import BackButton from "@/components/BackButton";
import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  changePassword,
  saveBuyerProfile,
  useBuyerProfile,
  type BuyerProfile,
} from "@/lib/buyerProfile";
import { PHONE_REGEX } from "@/lib/checkout-validation";
import { detectImageMime, IMAGE_TYPES, MAX_AVATAR_BYTES } from "@/lib/media";
import { effectiveStatus, useOrders } from "@/lib/orders";

type ProfileForm = Pick<
  BuyerProfile,
  "name" | "phone" | "address" | "city" | "postalCode" | "photo"
>;
type FieldErrors = Partial<Record<keyof ProfileForm, string>>;

const emptyForm: ProfileForm = {
  name: "",
  phone: "",
  address: "",
  city: "",
  postalCode: "",
  photo: "",
};

function toForm(profile: BuyerProfile): ProfileForm {
  return {
    name: profile.name,
    phone: profile.phone,
    address: profile.address,
    city: profile.city,
    postalCode: profile.postalCode,
    photo: profile.photo,
  };
}

function validate(form: ProfileForm): FieldErrors {
  const errors: FieldErrors = {};
  if (form.name.trim().length < 3 || form.name.trim().length > 100) {
    errors.name = "Nama harus 3-100 karakter.";
  }
  if (form.phone.trim() && !PHONE_REGEX.test(form.phone.trim())) {
    errors.phone = "No. HP harus berformat 08xxxxxxx, 628xxxxxxx, atau +628xxxxxxx.";
  }
  if (form.address.trim() && (form.address.trim().length < 15 || form.address.trim().length > 500)) {
    errors.address = "Alamat harus 15-500 karakter.";
  }
  if (form.city.trim().length > 100) {
    errors.city = "Kota maksimal 100 karakter.";
  }
  if (form.postalCode.trim() && !/^\d{5}$/.test(form.postalCode.trim())) {
    errors.postalCode = "Kode pos harus 5 digit angka.";
  }
  return errors;
}

export default function BuyerProfilePage() {
  const { profile, ready, error: profileError, refresh: refreshProfile } = useBuyerProfile();
  const { orders, error: ordersError, refresh: refreshOrders } = useOrders();
  const [form, setForm] = useState<ProfileForm>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ current: "", next: "", confirm: "" });
  const [passwordError, setPasswordError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const previewRef = useRef<string | null>(null);
  const savedRef = useRef<ProfileForm>(emptyForm);
  const syncedRef = useRef("");

  useEffect(() => {
    if (!ready) return;
    const signature = JSON.stringify(profile);
    if (syncedRef.current === signature) return;
    syncedRef.current = signature;
    const next = toForm(profile);
    savedRef.current = next;
    setForm(next);
  }, [ready, profile]);

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    []
  );

  const dirty = JSON.stringify(form) !== JSON.stringify(savedRef.current);
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function update(field: keyof ProfileForm, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setStatusMessage("");
    setErrorMessage("");
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  async function onPhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setStatusMessage("");
    setErrorMessage("");
    setUploading(true);
    const previousPhoto = form.photo;

    try {
      if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) {
        setErrorMessage("Format foto harus JPG, PNG, atau WebP.");
        return;
      }
      if (file.size === 0) {
        setErrorMessage("File foto kosong.");
        return;
      }
      if (file.size > MAX_AVATAR_BYTES) {
        setErrorMessage("Ukuran foto maksimal 2 MB.");
        return;
      }

      const detected = detectImageMime(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
      const expected =
        file.type === "image/png"
          ? "image/png"
          : file.type === "image/webp"
          ? "image/webp"
          : "image/jpeg";
      if (detected !== expected) {
        setErrorMessage("Isi berkas bukan gambar yang valid.");
        return;
      }

      const preview = URL.createObjectURL(file);
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      previewRef.current = preview;
      setForm((prev) => ({ ...prev, photo: preview }));

      const fd = new FormData();
      fd.append("purpose", "avatar");
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        if (previewRef.current === preview) {
          URL.revokeObjectURL(preview);
          previewRef.current = null;
        }
        setForm((prev) => ({ ...prev, photo: previousPhoto }));
        setErrorMessage(data.error || "Gagal mengunggah foto profil.");
        return;
      }

      if (previewRef.current === preview) {
        URL.revokeObjectURL(preview);
        previewRef.current = null;
      }
      setForm((prev) => ({ ...prev, photo: data.url ?? "" }));
      setStatusMessage("Foto berhasil diunggah. Klik Simpan Perubahan untuk menyimpannya ke profil.");
    } catch (err) {
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
        previewRef.current = null;
      }
      setForm((prev) => ({ ...prev, photo: previousPhoto }));
      setErrorMessage(err instanceof Error ? err.message : "Terjadi kesalahan saat mengunggah foto.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function removePhoto() {
    if (!form.photo) return;
    if (!window.confirm("Hapus foto profil ini?")) return;
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
    }
    update("photo", "");
    setStatusMessage("Foto akan dihapus setelah Simpan Perubahan.");
  }

  async function submitProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const errors = validate(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMessage("Periksa kembali data yang ditandai di bawah ini.");
      return;
    }

    setFieldErrors({});
    setStatusMessage("");
    setErrorMessage("");
    setSaving(true);
    try {
      await saveBuyerProfile({
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        postalCode: form.postalCode.trim(),
        photo: form.photo,
      });
      const saved = toForm({
        ...profile,
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        postalCode: form.postalCode.trim(),
        photo: form.photo,
      });
      savedRef.current = saved;
      setForm(saved);
      setStatusMessage("Profil berhasil disimpan ke database.");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Gagal menyimpan profil pembeli.");
    } finally {
      setSaving(false);
    }
  }

  async function submitPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPasswordError("");
    setPasswordMessage("");

    if (passwordForm.next.length < 6 || passwordForm.next.length > 255) {
      setPasswordError("Password baru harus 6-255 karakter.");
      return;
    }
    if (passwordForm.next !== passwordForm.confirm) {
      setPasswordError("Konfirmasi password tidak cocok.");
      return;
    }

    setChangingPassword(true);
    try {
      await changePassword(passwordForm.current, passwordForm.next);
      setPasswordForm({ current: "", next: "", confirm: "" });
      setPasswordMessage("Password berhasil diubah.");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Gagal mengubah password.");
    } finally {
      setChangingPassword(false);
    }
  }

  if (!ready) {
    return <main className="px-5 py-20 text-center text-mute">Memuat profil...</main>;
  }

  const field =
    "mt-1.5 w-full border bg-panel px-4 py-3 text-ink focus:border-volt focus:outline-none";
  const fieldClass = (name: keyof ProfileForm) =>
    `${field} ${fieldErrors[name] ? "border-hot" : "border-line"}`;
  const fieldError = (name: keyof ProfileForm) =>
    fieldErrors[name] ? (
      <span role="alert" className="mt-1 block text-xs text-hot">
        {fieldErrors[name]}
      </span>
    ) : null;

  const paid = orders.filter((o) => o.status === "paid").length;
  const pending = orders.filter((o) => effectiveStatus(o) === "pending").length;
  const initial = (form.name || profile.email || "?").charAt(0).toUpperCase();

  return (
    <main className="mx-auto max-w-4xl px-5 py-12">
      <BackButton href="/pembeli" label="Kembali ke beranda" />
      <p className="font-display text-xs font-semibold tracking-wider text-volt">AREA PEMBELI</p>
      <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Profil Saya</h1>
      <p className="mt-2 text-sm text-mute">
        Kelola data diri, foto profil, dan password akun Anda. Perubahan tersimpan di database.
      </p>

      {statusMessage && (
        <div role="status" className="mt-6 border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {statusMessage}
        </div>
      )}
      {(errorMessage || profileError) && (
        <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-hot/40 bg-hot/10 px-4 py-3 text-sm text-hot">
          <span>{errorMessage || profileError}</span>
          {profileError && !errorMessage && (
            <button type="button" onClick={() => void refreshProfile()} className="border border-hot/50 px-3 py-1 text-xs font-semibold">
              Coba lagi
            </button>
          )}
        </div>
      )}
      {dirty && (
        <p role="status" className="mt-3 text-xs text-gold">
          Ada perubahan yang belum disimpan.
        </p>
      )}

      <section className="mt-8 border border-line bg-panel p-6">
        <h2 className="font-display text-lg font-bold">Foto profil</h2>
        <div className="mt-4 flex flex-wrap items-center gap-5">
          <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-void text-3xl font-bold text-hot">
            {form.photo ? (
              <img src={form.photo} alt="Pratinjau foto profil" className="h-full w-full object-cover" />
            ) : (
              initial
            )}
          </div>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={onPhotoChange}
              className="hidden"
            />
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={uploading || saving}
                onClick={() => fileRef.current?.click()}
                className="chamfer-sm btn-volt-glow bg-volt px-4 py-2 text-xs font-semibold text-void disabled:opacity-50"
              >
                {uploading ? "Mengunggah..." : "Unggah / Ganti Foto"}
              </button>
              <button
                type="button"
                disabled={uploading || saving || !form.photo}
                onClick={removePhoto}
                className="rounded-lg border border-line px-4 py-2 text-xs font-semibold text-mute hover:text-hot disabled:opacity-50"
              >
                Hapus Foto
              </button>
            </div>
            <p className="mt-2 max-w-sm text-xs text-mute">
              JPG, PNG, atau WebP maksimal 2 MB. Foto baru tersimpan ke database setelah klik Simpan Perubahan.
            </p>
          </div>
        </div>
      </section>

      <form onSubmit={submitProfile} className="mt-6 space-y-5 border border-line bg-panel p-6">
        <h2 className="font-display text-lg font-bold">Data diri</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-mute">
            Nama
            <input
              required
              minLength={3}
              maxLength={100}
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
              className={fieldClass("name")}
            />
            {fieldError("name")}
          </label>
          <label className="block text-sm text-mute">
            Email
            <input
              readOnly
              value={profile.email}
              className="mt-1.5 w-full cursor-not-allowed border border-line bg-void/60 px-4 py-3 text-mute focus:outline-none"
            />
            <span className="mt-1 block text-xs text-mute">Email tidak dapat diubah</span>
          </label>
        </div>
        <label className="block text-sm text-mute">
          No. HP / WhatsApp
          <input
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
            placeholder="08xxxxxxxxxx"
            aria-invalid={Boolean(fieldErrors.phone)}
            className={fieldClass("phone")}
          />
          {fieldError("phone")}
        </label>
        <label className="block text-sm text-mute">
          Alamat lengkap
          <textarea
            rows={3}
            value={form.address}
            onChange={(e) => update("address", e.target.value)}
            placeholder="Jalan, nomor rumah, kelurahan, kecamatan"
            aria-invalid={Boolean(fieldErrors.address)}
            className={fieldClass("address")}
          />
          {fieldError("address")}
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-mute">
            Kota
            <input
              value={form.city}
              onChange={(e) => update("city", e.target.value)}
              maxLength={100}
              aria-invalid={Boolean(fieldErrors.city)}
              className={fieldClass("city")}
            />
            {fieldError("city")}
          </label>
          <label className="block text-sm text-mute">
            Kode pos
            <input
              inputMode="numeric"
              value={form.postalCode}
              onChange={(e) => update("postalCode", e.target.value)}
              maxLength={5}
              placeholder="12345"
              aria-invalid={Boolean(fieldErrors.postalCode)}
              className={fieldClass("postalCode")}
            />
            {fieldError("postalCode")}
          </label>
        </div>
        <button
          type="submit"
          disabled={saving || uploading}
          className="chamfer-sm btn-glow bg-hot px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {saving ? "Menyimpan..." : "Simpan Perubahan"}
        </button>
      </form>

      <section className="mt-6 border border-line bg-panel p-6">
        <h2 className="font-display text-lg font-bold">Ringkasan akun</h2>
        {ordersError ? (
          <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-hot/40 bg-hot/10 px-4 py-3 text-sm text-hot">
            <span>{ordersError}</span>
            <button type="button" onClick={() => void refreshOrders()} className="border border-hot/50 px-3 py-1 text-xs font-semibold">
              Coba lagi
            </button>
          </div>
        ) : (
          <>
            <dl className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="border border-line bg-void p-4">
                <dt className="text-xs text-mute">Total pesanan</dt>
                <dd className="mt-1 font-display text-2xl font-bold">{orders.length}</dd>
              </div>
              <div className="border border-line bg-void p-4">
                <dt className="text-xs text-mute">Lunas</dt>
                <dd className="mt-1 font-display text-2xl font-bold text-emerald-300">{paid}</dd>
              </div>
              <div className="border border-line bg-void p-4">
                <dt className="text-xs text-mute">Menunggu bayar</dt>
                <dd className="mt-1 font-display text-2xl font-bold text-gold">{pending}</dd>
              </div>
            </dl>
            <Link href="/pembeli/pesanan" className="mt-4 inline-block text-sm font-semibold text-volt hover:underline">
              Lihat pesanan saya →
            </Link>
          </>
        )}
      </section>

      <form onSubmit={submitPassword} className="mt-6 space-y-5 border border-line bg-panel p-6">
        <h2 className="font-display text-lg font-bold">Ubah password</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-mute">
            Password saat ini
            <input
              type="password"
              required
              value={passwordForm.current}
              onChange={(e) => setPasswordForm((prev) => ({ ...prev, current: e.target.value }))}
              className={field}
            />
          </label>
          <label className="block text-sm text-mute">
            Password baru
            <input
              type="password"
              required
              minLength={6}
              maxLength={255}
              value={passwordForm.next}
              onChange={(e) => setPasswordForm((prev) => ({ ...prev, next: e.target.value }))}
              className={field}
            />
          </label>
        </div>
        <label className="block text-sm text-mute">
          Konfirmasi password baru
          <input
            type="password"
            required
            value={passwordForm.confirm}
            onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirm: e.target.value }))}
            className={field}
          />
        </label>
        {passwordError && <p role="alert" className="text-sm text-hot">{passwordError}</p>}
        {passwordMessage && <p role="status" className="text-sm text-emerald-300">{passwordMessage}</p>}
        <button
          type="submit"
          disabled={changingPassword}
          className="chamfer-sm border border-line px-6 py-3 text-sm font-semibold text-ink hover:border-volt disabled:opacity-50"
        >
          {changingPassword ? "Mengubah password..." : "Ubah password"}
        </button>
      </form>
    </main>
  );
}
