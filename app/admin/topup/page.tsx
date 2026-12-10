"use client";
import { useState, type FormEvent } from "react";
import PageHead from "@/components/admin/PageHead";
import { games, rupiah } from "@/lib/data";
import type { TopupPack } from "@/lib/topup";
import {
  createTopupPack,
  deleteTopupPack,
  updateTopupPack,
  useTopupPacks,
} from "@/lib/topup-client";

type Message = { text: string; error: boolean };

export default function AdminTopupPage() {
  const { packs, ready, error: loadError, refresh } = useTopupPacks(true);
  const [filter, setFilter] = useState(games[0].id);
  const [form, setForm] = useState({ gameId: games[0].id, label: "", price: "", sortOrder: "0" });
  const [editId, setEditId] = useState<number | null>(null);
  const [edit, setEdit] = useState({ label: "", price: "", sortOrder: "0" });
  const [busyRow, setBusyRow] = useState<number | null>(null);
  const [busyForm, setBusyForm] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  if (!ready) return <p className="py-16 text-center text-mute">Memuat paket top up...</p>;

  const visible = packs.filter((pack) => pack.gameId === filter);

  async function addPack(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setBusyForm(true);
    try {
      await createTopupPack({
        gameId: form.gameId,
        label: form.label,
        price: Number(form.price),
        sortOrder: Number(form.sortOrder || 0),
      });
      await refresh();
      setForm({ gameId: form.gameId, label: "", price: "", sortOrder: "0" });
      setMessage({ text: "Paket top up berhasil ditambahkan.", error: false });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Gagal menambah paket top up.",
        error: true,
      });
    } finally {
      setBusyForm(false);
    }
  }

  function startEdit(pack: TopupPack) {
    setMessage(null);
    setEditId(pack.id);
    setEdit({
      label: pack.label,
      price: String(pack.price),
      sortOrder: String(pack.sortOrder),
    });
  }

  async function saveEdit(id: number) {
    setMessage(null);
    setBusyRow(id);
    try {
      await updateTopupPack(id, {
        label: edit.label,
        price: Number(edit.price),
        sortOrder: Number(edit.sortOrder || 0),
      });
      await refresh();
      setEditId(null);
      setMessage({ text: "Paket top up berhasil diperbarui.", error: false });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Gagal memperbarui paket top up.",
        error: true,
      });
    } finally {
      setBusyRow(null);
    }
  }

  async function toggleActive(pack: TopupPack) {
    setMessage(null);
    setBusyRow(pack.id);
    try {
      await updateTopupPack(pack.id, { active: !pack.active });
      await refresh();
      setMessage({
        text: pack.active ? "Paket berhasil dinonaktifkan." : "Paket berhasil diaktifkan.",
        error: false,
      });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Gagal mengubah status paket top up.",
        error: true,
      });
    } finally {
      setBusyRow(null);
    }
  }

  async function remove(pack: TopupPack) {
    if (!window.confirm(`Yakin ingin menghapus paket "${pack.label}"?`)) return;
    setMessage(null);
    setBusyRow(pack.id);
    try {
      await deleteTopupPack(pack.id);
      await refresh();
      setMessage({ text: "Paket top up berhasil dihapus.", error: false });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Gagal menghapus paket top up.",
        error: true,
      });
    } finally {
      setBusyRow(null);
    }
  }

  const field =
    "w-full rounded-lg border border-line bg-void px-3 py-2 text-sm text-ink focus:border-volt focus:outline-none";

  return (
    <div className="animate-fade-up">
      <PageHead
        title="Harga Top Up"
        desc="Atur paket dan harga top up yang dipakai pembeli. Perubahan harga hanya berlaku untuk pesanan baru."
      />

      {loadError && (
        <div role="alert" className="mt-4 border border-hot/40 bg-hot/10 px-4 py-3 text-sm text-hot">
          <p>{loadError}</p>
          <button type="button" onClick={() => void refresh()} className="mt-2 text-xs font-semibold underline">
            Coba lagi
          </button>
        </div>
      )}
      {message && (
        <p
          role={message.error ? "alert" : "status"}
          className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
            message.error
              ? "border-hot/40 bg-hot/10 text-hot"
              : "border-volt/40 bg-volt/10 text-volt"
          }`}
        >
          {message.text}
        </p>
      )}

      <section className="no-print mt-6 rounded-xl border border-line bg-panel p-5">
        <h3 className="font-display text-lg font-bold">Tambah paket</h3>
        <form onSubmit={addPack} className="mt-4 grid gap-3 sm:grid-cols-4">
          <label className="block text-xs font-semibold text-mute">
            Game
            <select
              value={form.gameId}
              onChange={(e) => setForm({ ...form, gameId: e.target.value })}
              className={field}
            >
              {games.map((game) => (
                <option key={game.id} value={game.id}>
                  {game.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-mute">
            Nama paket
            <input
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              placeholder="Contoh: 86 Diamonds"
              className={field}
            />
          </label>
          <label className="block text-xs font-semibold text-mute">
            Harga (Rp)
            <input
              type="number"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              placeholder="22000"
              className={field}
            />
          </label>
          <label className="block text-xs font-semibold text-mute">
            Urutan
            <input
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
              className={field}
            />
          </label>
          <button
            type="submit"
            disabled={busyForm}
            className="chamfer-sm btn-glow bg-hot px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-4"
          >
            {busyForm ? "Menyimpan..." : "Tambah paket"}
          </button>
        </form>
      </section>

      <div className="no-print mt-6 flex flex-wrap gap-2">
        {games.map((game) => (
          <button
            key={game.id}
            type="button"
            onClick={() => setFilter(game.id)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              filter === game.id ? "bg-hot text-white" : "border border-line bg-panel text-mute hover:text-ink"
            }`}
          >
            {game.name}
          </button>
        ))}
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl border border-line bg-panel">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line text-mute">
            <tr>
              <th className="p-4">Paket</th>
              <th className="p-4">Harga</th>
              <th className="p-4">Status</th>
              <th className="p-4">Urutan</th>
              <th className="p-4">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((pack) => (
              <tr key={pack.id} className="border-b border-line/50">
                <td className="p-4">
                  {editId === pack.id ? (
                    <input
                      value={edit.label}
                      onChange={(e) => setEdit({ ...edit, label: e.target.value })}
                      className={field}
                    />
                  ) : (
                    <span className="font-semibold">{pack.label}</span>
                  )}
                </td>
                <td className="p-4 font-semibold text-gold">
                  {editId === pack.id ? (
                    <input
                      type="number"
                      value={edit.price}
                      onChange={(e) => setEdit({ ...edit, price: e.target.value })}
                      className={field}
                    />
                  ) : (
                    rupiah(pack.price)
                  )}
                </td>
                <td className="p-4">
                  <span
                    className={`rounded px-2.5 py-1 text-xs font-semibold ${
                      pack.active ? "bg-volt/15 text-volt" : "bg-red-500/15 text-red-400"
                    }`}
                  >
                    {pack.active ? "Aktif" : "Nonaktif"}
                  </span>
                </td>
                <td className="p-4">
                  {editId === pack.id ? (
                    <input
                      type="number"
                      value={edit.sortOrder}
                      onChange={(e) => setEdit({ ...edit, sortOrder: e.target.value })}
                      className={field}
                    />
                  ) : (
                    pack.sortOrder
                  )}
                </td>
                <td className="p-4">
                  <div className="flex flex-wrap gap-2">
                    {editId === pack.id ? (
                      <>
                        <button
                          type="button"
                          disabled={busyRow === pack.id}
                          onClick={() => void saveEdit(pack.id)}
                          className="rounded-lg bg-volt/15 px-3 py-1.5 text-xs font-semibold text-volt disabled:opacity-50"
                        >
                          {busyRow === pack.id ? "Menyimpan..." : "Simpan"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditId(null)}
                          className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-mute"
                        >
                          Batal
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={busyRow === pack.id}
                          onClick={() => startEdit(pack)}
                          className="rounded-lg border border-line bg-void px-3 py-1.5 text-xs font-semibold hover:border-volt disabled:opacity-50"
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          disabled={busyRow === pack.id}
                          onClick={() => void toggleActive(pack)}
                          className="rounded-lg border border-line bg-void px-3 py-1.5 text-xs font-semibold hover:border-volt disabled:opacity-50"
                        >
                          {busyRow === pack.id ? "Memproses..." : pack.active ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                        <button
                          type="button"
                          disabled={busyRow === pack.id}
                          onClick={() => void remove(pack)}
                          className="rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/25 disabled:opacity-50"
                        >
                          Hapus
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-mute">
                  Belum ada paket untuk game ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs text-mute">
        Catatan: Perubahan harga hanya berlaku untuk pesanan baru. Pesanan lama tetap memakai harga yang tersimpan.
      </p>
    </div>
  );
}
