import mysql, { type ExecuteValues, type Pool, type PoolConnection } from "mysql2/promise";

declare global {
  var _mysqlPool: Pool | undefined;
}

export const DB_TIMEZONE = "+07:00";
const DB_OFFSET_MS = 7 * 60 * 60 * 1000;

export function toDbDateTime(value: Date): string {
  const local = new Date(value.getTime() + DB_OFFSET_MS);
  return local.toISOString().slice(0, 19).replace("T", " ");
}

const MYSQL_DATETIME = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})$/;

export function parseDbDateTime(value: unknown): string | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  let date: Date;
  if (value instanceof Date) {
    date = value;
  } else {
    const text = String(value);
    const match = MYSQL_DATETIME.exec(text);
    date = match ? new Date(`${match[1]}T${match[2]}${DB_TIMEZONE}`) : new Date(text);
  }
  const time = date.getTime();
  return Number.isNaN(time) ? undefined : date.toISOString();
}

export function getPool(): Pool {
  if (!global._mysqlPool) {
    global._mysqlPool = mysql.createPool({
      host: process.env.DB_HOST || "sql101.thsite.top",
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || "thsi_43664132",
      password: process.env.DB_PASSWORD || "",
      database: process.env.DB_NAME || "thsi_43664132_kel7dbgaming",
      waitForConnections: true,
      connectionLimit: 10,
      timezone: DB_TIMEZONE,
    });
  }
  return global._mysqlPool;
}

export async function query<T = unknown>(sql: string, params: ExecuteValues[] = []): Promise<T> {
  const [rows] = await getPool().execute(sql, params);
  return rows as T;
}

export async function withTransaction<T>(work: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const value = await work(conn);
    await conn.commit();
    return value;
  } catch (err) {
    try {
      await conn.rollback();
    } catch (rollbackError) {
      console.error("Gagal rollback transaksi:", rollbackError);
    }
    throw err;
  } finally {
    conn.release();
  }
}
