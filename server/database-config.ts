import type { PoolConfig } from "pg";

export const DEFAULT_DATABASE_URL =
  (process.env.DATABASE_URL || (() => { throw new Error("DATABASE_URL must be configured"); })());

export const databaseUrl =
  process.env.DATABASE_URL || DEFAULT_DATABASE_URL;

function isLocalDatabase(url: string): boolean {
  try {
    const hostname = new URL(url).hostname;
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  } catch {
    return false;
  }
}

function databaseSsl(): PoolConfig["ssl"] {
  if (process.env.DATABASE_SSL === "true") {
    return { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false" };
  }
  return false;
}

export const databasePoolConfig: PoolConfig = {
  connectionString: databaseUrl,
  connectionTimeoutMillis: 15_000,
  idleTimeoutMillis: 30_000,
  max: 20,
  statement_timeout: 30_000,
  ssl: isLocalDatabase(databaseUrl) ? false : databaseSsl(),
};