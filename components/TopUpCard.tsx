"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import PaymentMethodPicker from "@/components/pembeli/PaymentMethodPicker";
import { useSession } from "@/lib/auth";
import { games, rupiah } from "@/lib/data";
import { createOrder, type PaymentMethod } from "@/lib/orders";
import { packsByGame, validateTopupId } from "@/lib/topup";
import { useTopupPacks } from "@/lib/topup-client";

export default function TopUpCard() {
  const router = useRouter();
  const { session, ready: sessionReady } = useSession();
  const { packs, ready, error: packError, refresh } = useTopupPacks();
  const [gameId, setGameId] = useState(games[0].id);
  const [packId, setPackId] = useState<number | null>(null);
  const [playerId, setPlayerId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("qris");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const game = useMemo(() => games.find((item) => item.id === gameId)!, [gameId]);
  const gamePacks = useMemo(() => packsByGame(packs, gameId), [packs, gameId]);
  const pack = gamePacks.find((item) => item.id === packId) ?? gamePacks[0];
  const idError = validateTopupId(gameId, playerId, zoneId);

  async function pay() {
    if (!session) {
      setError("Silakan masuk untuk melanjutkan.");
      router.push("/login?next=/");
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

  const inputClass =
    "mt-2 w-full border border-line bg-void px-4 py-3 text-ink placeholder:text-mute/60 focus:border-volt focus:outline-none";

  return (
    <div className="chamfer bg-gradient-to-br from-volt via-line to-hot p-px">
      <div className="chamfer bg-panel p-6 sm:p-7">
        <h2 className="font-display text-xl font-bold">Top up sekarang</h2>

        <fieldset className="mt-5">
          <legend className="mb-2 text-sm text-mute">Pilih game</legend>
          <div className="grid grid-cols-2 gap-2">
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
                aria-pressed={item.id === gameId}
                className={`chamfer-sm bg-gradient-to-br ${item.tint} px-3 py-3 text-left text-sm font-semibold ${
                  item.id === gameId ? "brightness-110 ring-1 ring-volt" : "opacity-50 hover:opacity-85"
                }`}
              >
                {item.name}
              </button>
            ))}
          </div>
        </fieldset>

        <p className="mt-5 text-xs text-mute">{game.idHint}</p>
        <label className="mt-2 block text-sm text-mute">
          {gameId === "mlbb" ? "User ID" : "ID akun"}
          <input
            value={playerId}
            onChange={(e) => setPlayerId(e.target.value)}
            placeholder={gameId === "mlbb" ? "Contoh: 12345678" : "Masukkan ID akun"}
            className={inputClass}
          />
        </label>
        {gameId === "mlbb" && (
          <label className="mt-3 block text-sm text-mute">
            Zone ID
            <input
              value={zoneId}
              onChange={(e) => setZoneId(e.target.value)}
              placeholder="Contoh: 1234"
              className={inputClass}
            />
          </label>
        )}

        <fieldset className="mt-5">
          <legend className="mb-2 text-sm text-mute">Nominal {game.currency}</legend>
          {!ready && <p className="text-sm text-mute">Memuat paket top up...</p>}
          {ready && gamePacks.length === 0 && (
            <div className="border border-line bg-void p-3 text-sm text-mute">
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
            <div className="grid grid-cols-2 gap-2">
              {gamePacks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPackId(item.id)}
                  aria-pressed={pack?.id === item.id}
                  className={`border px-3 py-2 text-left ${
                    pack?.id === item.id ? "border-gold bg-gold/10" : "border-line hover:border-mute"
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

        <div className="mt-5">
          <PaymentMethodPicker value={method} onChange={setMethod} />
        </div>

        {error && (
          <p role="alert" className="mt-4 border border-hot/40 bg-hot/10 px-4 py-3 text-sm text-hot">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-line pt-5">
          <div>
            <p className="text-xs text-mute">Total bayar</p>
            <p className="font-display text-2xl font-bold text-gold">{pack ? rupiah(pack.price) : "-"}</p>
          </div>
          <button
            type="button"
            onClick={() => void pay()}
            disabled={submitting || !ready || !sessionReady || (session?.role === "buyer" ? !pack || Boolean(idError) : false)}
            className="chamfer-sm btn-glow bg-hot px-6 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? "Memproses..." : session?.role === "buyer" ? "Bayar sekarang" : "Masuk untuk bayar"}
          </button>
        </div>
        {idError && (playerId || zoneId) && <p className="mt-2 text-xs text-hot">{idError}</p>}
        {!idError && !playerId && <p className="mt-2 text-xs text-mute">Isi ID akun untuk melanjutkan.</p>}
      </div>
    </div>
  );
}
