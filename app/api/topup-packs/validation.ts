import { games } from "@/lib/data";

export function parseGameId(value: unknown): string | null {
  const gameId = typeof value === "string" ? value.trim() : "";
  return games.some((game) => game.id === gameId) ? gameId : null;
}

export function parseLabel(value: unknown): string | null {
  const label = typeof value === "string" ? value.trim() : "";
  return label.length >= 3 && label.length <= 100 ? label : null;
}

export function parseInteger(value: unknown, min: number, max: number): number | null {
  let text: string;
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) return null;
    text = String(value);
  } else if (typeof value === "string") {
    text = value.trim();
    if (!/^\d+$/.test(text)) return null;
  } else {
    return null;
  }
  const parsed = Number(text);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

export function parseActive(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (value === 1 || value === "1") return true;
  if (value === 0 || value === "0") return false;
  return null;
}

export function isDuplicateError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "ER_DUP_ENTRY"
  );
}
