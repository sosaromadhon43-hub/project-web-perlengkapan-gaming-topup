import { games } from "./data";

export type TopupPack = {
  id: number;
  gameId: string;
  label: string;
  price: number;
  active: boolean;
  sortOrder: number;
};

export function packsByGame(packs: TopupPack[], gameId: string): TopupPack[] {
  return packs.filter((pack) => pack.gameId === gameId);
}

export function validateTopupId(gameId: string, playerId: string, zoneId = ""): string | null {
  const player = playerId.trim();
  const zone = zoneId.trim();

  if (gameId === "mlbb") {
    if (!/^\d{5,12}$/.test(player)) return "User ID Mobile Legends harus 5-12 digit angka.";
    if (!/^\d{3,5}$/.test(zone)) return "Zone ID Mobile Legends harus 3-5 digit angka.";
    return null;
  }
  if (gameId === "ff") {
    return /^\d{6,14}$/.test(player) ? null : "Player ID Free Fire harus 6-14 digit angka.";
  }
  if (gameId === "genshin") {
    return /^\d{9}$/.test(player) ? null : "UID Genshin Impact harus 9 digit angka.";
  }
  if (gameId === "valorant") {
    return /^[^#\s]{1,30}#[A-Za-z0-9]{1,10}$/.test(player)
      ? null
      : "Riot ID Valorant harus berformat Nama#Tag (contoh: Player#ID1).";
  }
  return "Game top up tidak dikenal.";
}

export function formatTopupDetail(gameId: string, playerId: string, zoneId = ""): string {
  if (gameId === "mlbb") return `User ID: ${playerId.trim()} | Zone ID: ${zoneId.trim()}`;
  if (gameId === "genshin") return `UID: ${playerId.trim()}`;
  if (gameId === "valorant") return `Riot ID: ${playerId.trim()}`;
  return `Player ID: ${playerId.trim()}`;
}

export function parseTopupDetail(detail: string): { playerId: string; zoneId?: string } | null {
  const text = detail.trim();
  const mlbb = /^User ID: (\d{5,12}) \| Zone ID: (\d{3,5})$/.exec(text);
  if (mlbb) return { playerId: mlbb[1], zoneId: mlbb[2] };
  const ff = /^Player ID: (\d{6,14})$/.exec(text);
  if (ff) return { playerId: ff[1] };
  const genshin = /^UID: (\d{9})$/.exec(text);
  if (genshin) return { playerId: genshin[1] };
  const valorant = /^Riot ID: (.+)$/.exec(text);
  if (valorant) return { playerId: valorant[1] };
  return null;
}

export function parseTopupName(name: string): { gameId: string; packLabel: string } | null {
  const game = games.find((item) => name.startsWith(`${item.name} - `));
  if (!game) return null;
  return { gameId: game.id, packLabel: name.slice(`${game.name} - `.length) };
}

export const TOPUP_FULFILLMENT_STATUSES = ["diproses", "selesai", "dibatalkan"] as const;
export type TopupFulfillmentStatus = (typeof TOPUP_FULFILLMENT_STATUSES)[number];

export const topupFulfillmentLabel: Record<TopupFulfillmentStatus, string> = {
  diproses: "Diproses",
  selesai: "Berhasil dikirim",
  dibatalkan: "Dibatalkan",
};
