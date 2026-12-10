"use client";
import PageHead from "@/components/admin/PageHead";
import TablePagination from "@/components/admin/TablePagination";
import { useMemo, useState } from "react";
import { removeUser, useUsers } from "@/lib/auth";
import { useSellerProfiles } from "@/lib/profiles";

export default function AdminUsersPage() {
  const { users, ready, error, refresh } = useUsers();
  const { profiles } = useSellerProfiles();
  const [deletingEmail, setDeletingEmail] = useState("");
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.name, u.email, u.phone ?? ""].some((value) => value.toLowerCase().includes(q))
    );
  }, [users, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 10));
  const safePage = Math.min(page, pageCount);
  const shown = filtered.slice((safePage - 1) * 10, safePage * 10);

  async function onDelete(email: string) {
    if (!window.confirm(`Hapus pengguna ${email}? Tindakan ini tidak dapat dibatalkan.`)) return;

    setMessage("");
    setActionError("");
    setDeletingEmail(email);
    try {
      await removeUser(email);
      setMessage(`Pengguna ${email} berhasil dihapus.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal menghapus pengguna.");
    } finally {
      setDeletingEmail("");
    }
  }

  if (!ready) return <p className="py-16 text-center text-mute">Memuat pengguna...</p>;

  return (
    <div className="animate-fade-up">
      <PageHead title="Pengguna" desc="Daftar akun pembeli, seller, dan admin yang tersimpan di MySQL." />

      {message && (
        <p role="status" className="mt-6 border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {message}
        </p>
      )}
      {(actionError || error) && (
        <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-hot/40 bg-hot/10 px-4 py-3 text-sm text-hot">
          <span>{actionError || error}</span>
          {error && !actionError && (
            <button type="button" onClick={() => void refresh()} className="border border-hot/50 px-3 py-1 text-xs font-semibold">
              Coba lagi
            </button>
          )}
        </div>
      )}

      <label className="mt-6 block max-w-sm text-xs font-semibold text-mute">
        Cari pengguna
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Nama, email, atau no. HP"
          className="mt-1.5 w-full rounded-lg border border-line bg-panel px-3.5 py-2.5 text-sm text-ink placeholder:text-mute focus:border-volt focus:outline-none"
        />
      </label>

      <div className="mt-6 overflow-x-auto rounded-xl border border-line bg-panel">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line text-mute">
            <tr>
              <th className="p-4">Nama</th>
              <th className="p-4">Email</th>
              <th className="p-4">No. HP</th>
              <th className="p-4">Role</th>
              <th className="p-4">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((u) => (
              <tr key={u.email} className="border-b border-line/50">
                <td className="p-4 font-semibold">
                  <div className="flex items-center gap-2">
                    {u.role === "buyer" && (
                      <span className="grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-void text-xs font-bold text-hot">
                        {u.photo ? (
                          <img src={u.photo} alt="" aria-hidden="true" className="h-full w-full object-cover" />
                        ) : (
                          u.name.charAt(0).toUpperCase()
                        )}
                      </span>
                    )}
                    <span>
                      {u.name}
                      {u.role === "seller" && profiles[u.email]?.name && (
                        <span className="ml-2 text-xs text-volt">({profiles[u.email].name})</span>
                      )}
                    </span>
                  </div>
                </td>
                <td className="p-4 text-mute">{u.email}</td>
                <td className="p-4 text-mute">
                  {u.role === "buyer" && u.phone ? u.phone : "-"}
                </td>
                <td className="p-4 uppercase text-xs font-bold text-gold">{u.role}</td>
                <td className="p-4">
                  {u.demo ? (
                    <span className="text-xs text-mute">Akun demo</span>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(deletingEmail)}
                      onClick={() => void onDelete(u.email)}
                      className="rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/25 disabled:opacity-50"
                    >
                      {deletingEmail === u.email ? "Menghapus..." : "Hapus"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-mute">
                  Tidak ada pengguna yang cocok dengan pencarian.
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
