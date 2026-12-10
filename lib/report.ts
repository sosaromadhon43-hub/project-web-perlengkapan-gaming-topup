import { effectiveStatus, type Order } from "./orders";

export type ReportGranularity = "daily" | "monthly";
export type Bucket = {
  key: string;
  label: string;
  start: Date;
  end: Date;
  revenue: number;
  count: number;
};
export type ReportRange = { start: Date; end: Date };

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;

function wibParts(value: Date) {
  const shifted = new Date(value.getTime() + WIB_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
  };
}

function wibDate(year: number, month: number, day = 1): Date {
  return new Date(Date.UTC(year, month, day) - WIB_OFFSET_MS);
}

function parseDateInput(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = wibDate(year, month, day);
  const parts = wibParts(date);
  if (parts.year !== year || parts.month !== month || parts.day !== day) return null;
  return { year, month, day };
}

export function toDateInputValue(value: Date): string {
  const { year, month, day } = wibParts(value);
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function shiftDateInput(value: string, days: number): string {
  const parsed = parseDateInput(value);
  if (!parsed) return value;
  return toDateInputValue(new Date(wibDate(parsed.year, parsed.month, parsed.day).getTime() + days * DAY_MS));
}

export function startOfMonthInput(value: string, monthsBack = 0): string {
  const parsed = parseDateInput(value);
  if (!parsed) return value;
  const total = parsed.year * 12 + parsed.month - monthsBack;
  return toDateInputValue(wibDate(Math.floor(total / 12), total % 12, 1));
}

export function formatWibDate(value: Date): string {
  return new Date(value.getTime() + WIB_OFFSET_MS).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatReportDateInput(value: string): string {
  const parsed = parseDateInput(value);
  if (!parsed) return value;
  return formatWibDate(wibDate(parsed.year, parsed.month, parsed.day));
}

export function formatWibDateTime(value: Date): string {
  const { year, day } = wibParts(value);
  const shifted = new Date(value.getTime() + WIB_OFFSET_MS);
  const time = shifted.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
  return `${String(day).padStart(2, "0")} ${shifted.toLocaleString("id-ID", {
    month: "short",
    timeZone: "UTC",
  })} ${year} ${time} WIB`;
}

export function reportDateRange(fromStr: string, toStr: string): ReportRange | null {
  const from = parseDateInput(fromStr);
  const to = parseDateInput(toStr);
  if (!from || !to) return null;

  const start = wibDate(from.year, from.month, from.day);
  const endDay = wibDate(to.year, to.month, to.day);
  if (start.getTime() > endDay.getTime()) return null;
  return { start, end: new Date(endDay.getTime() + DAY_MS) };
}

export function buildReportByRange(
  orders: Order[],
  fromStr: string,
  toStr: string,
  granularity?: ReportGranularity
): Bucket[] {
  const from = parseDateInput(fromStr);
  const to = parseDateInput(toStr);
  const range = reportDateRange(fromStr, toStr);
  if (!from || !to || !range) return [];

  const diffDays = Math.round((range.end.getTime() - range.start.getTime()) / DAY_MS);
  const mode: ReportGranularity = granularity ?? (diffDays > 62 ? "monthly" : "daily");

  const paidOrders = orders.filter((o) => effectiveStatus(o) === "paid");
  const buckets: Bucket[] = [];

  if (mode === "daily") {
    for (let i = 0; i < diffDays; i += 1) {
      const start = new Date(range.start.getTime() + i * DAY_MS);
      const end = new Date(start.getTime() + DAY_MS);
      const label = start.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        timeZone: "UTC",
      });
      buckets.push({
        key: toDateInputValue(start),
        label: `${label} ${start.getUTCFullYear()}`,
        start,
        end,
        revenue: 0,
        count: 0,
      });
    }
  } else {
    let cursor = wibDate(from.year, from.month, 1);
    const limit = wibDate(to.year, to.month, 1);
    while (cursor.getTime() <= limit.getTime()) {
      const parts = wibParts(cursor);
      const monthStart = wibDate(parts.year, parts.month, 1);
      const monthEnd = wibDate(parts.year, parts.month + 1, 1);
      const label = cursor.toLocaleDateString("id-ID", {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      });
      buckets.push({
        key: `${parts.year}-${String(parts.month + 1).padStart(2, "0")}`,
        label,
        start: new Date(Math.max(monthStart.getTime(), range.start.getTime())),
        end: new Date(Math.min(monthEnd.getTime(), range.end.getTime())),
        revenue: 0,
        count: 0,
      });
      cursor = monthEnd;
    }
  }

  for (const o of paidOrders) {
    const time = new Date(o.paidAt ?? o.createdAt).getTime();
    const bucket = buckets.find((b) => time >= b.start.getTime() && time < b.end.getTime());
    if (bucket) {
      bucket.revenue += o.total;
      bucket.count += 1;
    }
  }

  return buckets;
}

export function buildLastNDays(orders: Order[], days: number): Bucket[] {
  const today = toDateInputValue(new Date());
  return buildReportByRange(orders, shiftDateInput(today, -(days - 1)), today, "daily");
}
