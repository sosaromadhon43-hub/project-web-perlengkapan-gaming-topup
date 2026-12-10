/**
 * PAYMENT GATEWAY SANDBOX (tiruan).
 * Meniru alur gateway seperti Midtrans/Xendit mode sandbox: transaksi punya nomor referensi,
 * batas waktu bayar, kanal (bank/e-wallet), dan simulator untuk menentukan hasil.
 * TIDAK ADA uang sungguhan dan tidak ada koneksi ke bank/penyedia mana pun.
 * Nanti saat memakai gateway sungguhan, cukup ganti isi file ini dengan pemanggilan API.
 */
export const wallets = ["GoPay", "OVO", "DANA", "ShopeePay"] as const;

export const banks = [
  { id: "bca", name: "BCA", prefix: "39017" },
  { id: "bni", name: "BNI", prefix: "8808" },
  { id: "bri", name: "BRI", prefix: "26215" },
  { id: "mandiri", name: "Mandiri", prefix: "88908" },
] as const;

/** Nomor Virtual Account palsu, konsisten per invoice. */
export function vaNumber(prefix: string, invoice: string) {
  const digits = invoice.replace(/\D/g, "").slice(-10).padStart(10, "0");
  return prefix + digits;
}

export const testCards = {
  success: "4811 1111 1111 1114",
  denied: "4911 1111 1111 1113",
};

export type CardResult = { kind: "approved" | "declined" | "invalid"; message: string };

/** Simulasi otorisasi kartu. Hanya dua kartu uji sandbox yang dikenali. */
export function chargeCard(number: string, expiry: string, cvv: string): CardResult {
  const n = number.replace(/\D/g, "");
  if (n.length !== 16) return { kind: "invalid", message: "Nomor kartu harus 16 digit." };
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) return { kind: "invalid", message: "Masa berlaku harus berformat BB/TT, mis. 12/30." };
  if (!/^\d{3}$/.test(cvv)) return { kind: "invalid", message: "CVV harus 3 digit." };
  if (n === testCards.success.replace(/\D/g, "")) return { kind: "approved", message: "Disetujui" };
  if (n === testCards.denied.replace(/\D/g, "")) return { kind: "declined", message: "Kartu ditolak oleh bank penerbit (sandbox)." };
  return { kind: "invalid", message: "Gunakan kartu uji sandbox yang tertera di bawah." };
}

export function formatCountdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export const processingSteps = ["Menghubungi gateway...", "Memverifikasi pembayaran...", "Mengonfirmasi ke merchant..."];
