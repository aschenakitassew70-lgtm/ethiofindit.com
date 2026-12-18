import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export interface SafeDatabaseOptions {
  foreignKeys?: boolean;
  busyTimeoutMs?: number;
  journalMode?: 'WAL' | 'DELETE';
}

function isCorruptionError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err || '');
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
  return (
    code === 'SQLITE_CORRUPT' ||
    code === 'SQLITE_NOTADB' ||
    /malformed|corrupt|not a database/i.test(message)
  );
}

function moveCorruptDbFilesToBackup(dbFilePath: string): void {
  const dir = path.dirname(dbFilePath);
  const base = path.basename(dbFilePath);
  const backupDir = path.join(dir, 'corrupt_backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  for (const suffix of ['', '-wal', '-shm']) {
    const target = `${dbFilePath}${suffix}`;
    if (fs.existsSync(target)) {
      const dest = path.join(backupDir, `${base}${suffix}.corrupt-${stamp}`);
      try {
        fs.renameSync(target, dest);
      } catch {
        try {
          fs.unlinkSync(target);
        } catch {
          // Ignore unremovable leftover file
        }
      }
    }
  }
}

function configureConnection(db: Database.Database, options: SafeDatabaseOptions): void {
  const journalMode = options.journalMode ?? 'WAL';
  db.pragma(`journal_mode = ${journalMode}`);
  if (options.foreignKeys) {
    db.pragma('foreign_keys = ON');
  }
  db.pragma(`busy_timeout = ${options.busyTimeoutMs ?? 5000}`);
  // Force reading sqlite_master to detect corrupt header/schema immediately on boot
  db.prepare('SELECT name FROM sqlite_master LIMIT 1').get();
}

/**
 * Opens a SQLite database safely. If the file is corrupt/malformed (e.g. from an
 * uncheckpointed crash or container restart), backs it up under data/corrupt_backups
 * and recreates a clean file so the server never crashes during startup.
 */
export function openSafeDatabase(
  dbFilePath: string,
  options: SafeDatabaseOptions = {}
): Database.Database {
  const dir = path.dirname(dbFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  let db: Database.Database | null = null;
  try {
    db = new Database(dbFilePath);
    configureConnection(db, options);
    return db;
  } catch (err) {
    if (db) {
      try {
        db.close();
      } catch {
        // Ignore close error on corrupt handle
      }
    }
    if (!isCorruptionError(err)) {
      throw err;
    }
    console.error(
      `[safeSqlite] Detected corrupted SQLite database at ${dbFilePath}; backing up and recreating cleanly.`
    );
    moveCorruptDbFilesToBackup(dbFilePath);
    const freshDb = new Database(dbFilePath);
    configureConnection(freshDb, options);
    return freshDb;
  }
}
