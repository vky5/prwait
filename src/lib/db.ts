// Postgres-backed cache: one row per repo, holding the last computed
// RepoStats plus when it was refreshed. Needs DATABASE_URL in the
// environment — see .env.local.example.

import { Pool } from "pg";
import type { RepoStats } from "./types";

export class DbNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL is not set");
    this.name = "DbNotConfiguredError";
  }
}

const TTL_MS = 1000 * 60 * 60 * 24;

let pool: Pool | null = null;
let initialized = false;

function getPool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) throw new DbNotConfiguredError();
  if (!pool) pool = new Pool({ connectionString: url });
  return pool;
}

async function ensureTable(): Promise<void> {
  if (initialized) return;
  await getPool().query(`
    CREATE TABLE IF NOT EXISTS repo_stats (
      repo TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      last_refreshed_at TIMESTAMPTZ NOT NULL
    )
  `);
  initialized = true;
}

export async function getCachedStats(repoKey: string): Promise<RepoStats | null> {
  await ensureTable();
  const { rows } = await getPool().query(
    "SELECT data, last_refreshed_at FROM repo_stats WHERE repo = $1",
    [repoKey],
  );
  if (rows.length === 0) return null;

  const isFresh = Date.now() - new Date(rows[0].last_refreshed_at).getTime() < TTL_MS;
  return isFresh ? (rows[0].data as RepoStats) : null;
}

export async function setCachedStats(repoKey: string, data: RepoStats): Promise<void> {
  await ensureTable();
  await getPool().query(
    `INSERT INTO repo_stats (repo, data, last_refreshed_at)
     VALUES ($1, $2, now())
     ON CONFLICT (repo) DO UPDATE SET data = $2, last_refreshed_at = now()`,
    [repoKey, data],
  );
}
