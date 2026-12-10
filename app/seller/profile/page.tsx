"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth";
import { deleteSellerProfile, saveSellerProfile, useSellerProfiles, type StoreProfile } from "@/lib/profiles";

const createEmptyProfile = (email = ""): StoreProfile => ({
  name: "",
  description: "",
  address: "",
  phone: "",
  email,
  logo: "",
});

export default function SellerProfilePage() {
  const router = useRouter();
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const { session, ready: sessionReady } = useSession();
  const {
    profiles,
    ready: profilesReady,
    error: profilesError,
    refresh: refreshProfiles,
  } = useSellerProfiles();

  const [formData, setFormData] = useState<StoreProfile>(createEmptyProfile());
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (!sessionReady) return;
    if (!session || session.role !== "seller") router.replace("/login");
  }, [session, sessionReady, router]);

  useEffect(() => {
    if (!session || !profilesReady) return;
    const saved = profiles[session.email];
    setFormData({
      name: saved?.name ?? "",
      description: saved?.description ?? "",
      address: saved?.address ?? "",
      phone: saved?.phone ?? "",
      email: saved?.email ?? session.email,
      logo: saved?.logo ?? "",
    });
  }, [session, profiles, profilesReady]);

  const handleChange = (field: keyof StoreProfile, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setStatusMessage("");
    setErrorMessage("");
  };

  async function handleLogoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setStatusMessage("");
    setErrorMessage("");
    setUploading(true);

    try {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
        setErrorMessage("Format logo harus JPG, PNG, atau WebP.");
        return;
      }
      if (file.size === 0) {
        setErrorMessage("File logo kosong.");
        return;
      }
      if (file.size > 3 * 1024 * 1024) {
        setErrorMessage("Ukuran logo maksimal 3 MB.");
        return;
      }

      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setErrorMessage(data.error || "Gagal mengunggah logo.");
        return;
      }

      handleChange("logo", data.url);
      setStatusMessage("Logo berhasil diunggah. Klik Simpan Profil Toko untuk menyimpan perubahan.");
    } catch {
      setErrorMessage("Terjadi kesalahan saat mengunggah logo.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!session) return;
    if (!formData.name.trim()) {
      setErrorMessage("Nama toko wajib diisi.");
      return;
    }

    setStatusMessage("");
    setErrorMessage("");
    setSaving(true);
    try {
      await saveSellerProfile({
        ...formData,
        name: formData.name.trim(),
        email: (formData.email ?? "").trim() || session.email,
      });
      setStatusMessage("Profil toko berhasil disimpan ke database.");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Gagal menyimpan profil toko.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!session) return;
    if (!window.confirm("Reset profil toko ke pengaturan awal?")) return;

    setStatusMessage("");
    setErrorMessage("");
    setResetting(true);
    try {
      await deleteSellerProfile();
      setFormData(createEmptyProfile(session.email));
      if (logoInputRef.current) logoInputRef.current.value = "";
      setStatusMessage("Profil toko direset di database.");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Gagal mereset profil toko.");
    } finally {
      setResetting(false);
    }
  };

  if (!sessionReady || !profilesReady || !session || session.role !== "seller") {
    return <div className="grid min-h-screen place-items-center text-mute">Memuat profil toko...</div>;
  }

  return (
    <main className="min-h-screen bg-void p-5 text-ink md:p-8">
      <div className="mx-auto max-w-4xl">
        <p className="text-sm font-semibold text-hot">SELLER MANAGEMENT</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Profil Toko</h1>
        <p className="mt-2 text-sm text-mute">
          Informasi toko akan tampil di katalog pembeli dan tersimpan di MySQL.
        </p>

        {statusMessage && (
          <div className="mt-6 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
            {statusMessage}
          </div>
        )}
        {(errorMessage || profilesError) && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            <span>{errorMessage || profilesError}</span>
            {profilesError && (
              <button
                type="button"
                onClick={() => void refreshProfiles()}
                className="rounded-lg border border-red-400/40 px-3 py-1 text-xs font-semibold"
              >
                Coba lagi
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-8 space-y-6 rounded-xl border border-line bg-panel p-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-line bg-void text-2xl font-bold text-hot">
              {formData.logo ? (
                <img src={formData.logo} alt="Logo toko" className="h-full w-full object-cover" />
              ) : (
                (formData.name || "T").charAt(0).toUpperCase()
              )}
            </div>
            <div>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading || saving || resetting}
                onClick={() => logoInputRef.current?.click()}
                className="chamfer-sm btn-volt-glow bg-volt px-4 py-2 text-xs font-semibold text-void disabled:opacity-50"
              >
                {uploading
                  ? "Mengunggah logo..."
                  : formData.logo
                  ? "Ganti Logo Toko"
                  : "Upload Logo Toko"}
              </button>
              <p className="mt-1.5 text-xs text-mute">JPG, PNG, atau WebP (maks. 3 MB).</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-mute">
              Nama Toko
              <input
                required
                value={formData.name}
                onChange={(e) => handleChange("name", e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-line bg-void px-4 py-3 text-ink focus:border-volt focus:outline-none"
              />
            </label>
            <label className="block text-sm text-mute">
              No. WhatsApp / Telepon
              <input
                value={formData.phone}
                onChange={(e) => handleChange("phone", e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-line bg-void px-4 py-3 text-ink focus:border-volt focus:outline-none"
              />
            </label>
          </div>

          <label className="block text-sm text-mute">
            Email Kontak Toko
            <input
              type="email"
              value={formData.email}
              onChange={(e) => handleChange("email", e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-void px-4 py-3 text-ink focus:border-volt focus:outline-none"
            />
          </label>

          <label className="block text-sm text-mute">
            Alamat Toko
            <textarea
              rows={2}
              value={formData.address}
              onChange={(e) => handleChange("address", e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-void px-4 py-3 text-ink focus:border-volt focus:outline-none"
            />
          </label>

          <label className="block text-sm text-mute">
            Deskripsi Toko
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => handleChange("description", e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-void px-4 py-3 text-ink focus:border-volt focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving || uploading || resetting}
              className="chamfer-sm btn-glow bg-hot px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan Profil Toko"}
            </button>
            <button
              type="button"
              disabled={resetting || saving || uploading}
              onClick={handleReset}
              className="rounded-lg border border-line px-5 py-3 text-sm font-semibold text-mute hover:text-ink disabled:opacity-50"
            >
              {resetting ? "Mereset..." : "Reset"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
