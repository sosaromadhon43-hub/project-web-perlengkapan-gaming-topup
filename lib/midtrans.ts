import { CoreApi, Snap } from "midtrans-client";
import { parseDbDateTime, toDbDateTime } from "./db";

const isProduction = process.env.MIDTRANS_IS_PRODUCTION === "true";
const serverKey = process.env.MIDTRANS_SERVER_KEY || "";
const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || "";

export function createSnapClient(): Snap {
  return new Snap({
    isProduction,
    serverKey,
    clientKey,
  });
}

export function createCoreClient(): CoreApi {
  return new CoreApi({
    isProduction,
    serverKey,
    clientKey,
  });
}

export function hasMidtransServerKey(): boolean {
  return Boolean(serverKey);
}

export function parseMidtransExpiry(value: unknown): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return null;

  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\s*(Z|[+-]\d{2}:?\d{2}))?$/.exec(text);
  if (match) {
    const zone =
      match[3] === "Z" || match[3] === undefined
        ? match[3] ?? "+07:00"
        : `${match[3].slice(0, 3)}:${match[3].slice(3)}`;
    const date = new Date(`${match[1]}T${match[2]}${zone}`);
    return Number.isNaN(date.getTime()) ? null : toDbDateTime(date);
  }

  const parsed = parseDbDateTime(text);
  return parsed ? toDbDateTime(new Date(parsed)) : null;
}

/**
 * Kanal pembayaran non-tunai (Sandbox). Tidak memakai cstore (Alfamart/Indomaret) atau tunai.
 */
export const NON_CASH_CHANNELS_BY_METHOD: Record<string, string[]> = {
  qris: ["other_qris", "gopay", "shopeepay"],
  va: ["bca_va", "bni_va", "bri_va", "permata_va", "echannel", "cimb_va"],
  ewallet: ["gopay", "shopeepay", "dana"],
  card: ["credit_card"],
};
