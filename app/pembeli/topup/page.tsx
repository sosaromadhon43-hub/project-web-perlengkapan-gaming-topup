"use client";
import BackButton from "@/components/BackButton";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import PaymentMethodPicker from "@/components/pembeli/PaymentMethodPicker";
import { useSession } from "@/lib/auth";
import { games, rupiah } from "@/lib/data";
import { createOrder, type PaymentMethod } from "@/lib/orders";
import { packsByGame, validateTopupId } from "@/lib/topup";
import { useTopupPacks } from "@/lib/topup-client";

export default function TopUpPage() {
  const router = useRouter();
  const { session, ready: sessionReady } = useSession();
  const { packs, ready, error: packError, refresh } = useTopupPacks();
  const [gameId, setGameId] = useState(games[0].id);
  const [packId, setPackId] = useState<number | null>(null);
  const [playerId, setPlayerId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("qris");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const game = useMemo(() => games.find((item) => item.id === gameId)!, [gameId]);
  const gamePacks = useMemo(() => packsByGame(packs, gameId), [packs, gameId]);
  const pack = gamePacks.find((item) => item.id === packId) ?? gamePacks[0];
  const idError = validateTopupId(gameId, playerId, zoneId);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!session) {
      setError("Silakan masuk untuk melanjutkan.");
      router.push("/login?next=/pembeli/topup");
      return;
    }
    if (session.role !== "buyer") {
      setError("Top up hanya tersedia untuk akun pembeli.");
      return;
    }
    if (!ready || packError) {
      setError("Paket top up belum tersedia. Coba muat ulang paket.");
      return;
    }
    if (!pack) {
      setError("Belum ada paket untuk game ini.");
      return;
    }
    if (idError) {
      setError(idError);
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const order = await createOrder({
        items: [
          {
            kind: "topup",
            gameId,
            packLabel: pack.label,
            playerId: playerId.trim(),
            zoneId: gameId === "mlbb" ? zoneId.trim() : undefined,
            qty: 1,
          },
        ],
        method,
      });
      router.push(`/pembeli/pembayaran?inv=${order.invoice}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat transaksi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <BackButton href="/pembeli" label="Kembali ke beranda" />
      <h1 className="font-display text-3xl font-bold sm:text-4xl">Top up game</h1>
      <p className="mt-1 text-sm text-mute">
        Pilih game, masukkan ID akun, lalu selesaikan pembayaran non-tunai di Midtrans Sandbox.
      </p>

      <form onSubmit={submit} className="mt-8 space-y-6">
        <fieldset>
          <legend className="mb-2 text-sm text-mute">1. Pilih game</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {games.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setGameId(item.id);
                  setPackId(null);
                  setPlayerId("");
                  setZoneId("");
                }}
                className={`chamfer-sm bg-gradient-to-br ${item.tint} px-4 py-4 text-left text-sm font-semibold ${
                  item.id === gameId ? "ring-2 ring-volt brightness-110" : "opacity-55 hover:opacity-90"
                }`}
              >
                {item.name}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-2 text-sm text-mute">2. {game.idHint}</legend>
          <label className="block text-sm text-mute">
            {gameId === "mlbb" ? "User ID" : "ID akun"}
            <input
              value={playerId}
              onChange={(e) => setPlayerId(e.target.value)}
              placeholder={gameId === "mlbb" ? "Contoh: 12345678" : "Masukkan ID akun"}
              className="mt-2 w-full border border-line bg-panel px-4 py-3 text-ink focus:border-volt focus:outline-none"
            />
          </label>
          {gameId === "mlbb" && (
            <label className="block text-sm text-mute">
              Zone ID
              <input
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value)}
                placeholder="Contoh: 1234"
                className="mt-2 w-full border border-line bg-panel px-4 py-3 text-ink focus:border-volt focus:outline-none"
              />
            </label>
          )}
          {idError && (playerId || zoneId) && <p className="text-xs text-hot">{idError}</p>}
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm text-mute">3. Pilih nominal {game.currency}</legend>
          {!ready && <p className="text-sm text-mute">Memuat paket top up...</p>}
          {ready && gamePacks.length === 0 && (
            <div className="border border-line bg-panel p-4 text-sm text-mute">
              <p>Belum ada paket untuk game ini.</p>
              <button
                type="button"
                onClick={() => void refresh()}
                className="mt-2 text-xs font-semibold text-volt hover:underline"
              >
                Coba lagi
              </button>
            </div>
          )}
          {ready && gamePacks.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {gamePacks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPackId(item.id)}
                  className={`border px-4 py-3 text-left ${
                    pack?.id === item.id
                      ? "border-gold bg-gold/10"
                      : "border-line bg-panel hover:border-mute"
                  }`}
                >
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className="text-xs text-gold">{rupiah(item.price)}</span>
                </button>
              ))}
            </div>
          )}
          {packError && (
            <div role="alert" className="mt-3 border border-hot/40 bg-hot/10 px-4 py-3 text-sm text-hot">
              <p>{packError}</p>
              <button
                type="button"
                onClick={() => void refresh()}
                className="mt-2 text-xs font-semibold underline"
              >
                Coba lagi
              </button>
            </div>
          )}
        </fieldset>

        <div className="border border-line bg-panel p-5">
          <PaymentMethodPicker value={method} onChange={setMethod} />
        </div>

        {error && (
          <p role="alert" className="border border-hot/40 bg-hot/10 px-4 py-3 text-sm text-hot">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
          <div>
            <p className="text-xs text-mute">Total pembayaran</p>
            <p className="font-display text-3xl font-bold text-gold">{pack ? rupiah(pack.price) : "-"}</p>
          </div>
          <button
            type="submit"
            disabled={submitting || !ready || !sessionReady || (session?.role === "buyer" ? !pack || Boolean(idError) : false)}
            className="chamfer-sm btn-glow bg-hot px-7 py-3.5 font-semibold text-white disabled:opacity-40"
          >
            {submitting ? "Menghubungkan Midtrans..." : "Lanjut ke pembayaran"}
          </button>
        </div>
      </form>
    </main>
  );
}
