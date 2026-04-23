import nano, { type DocumentScope } from 'nano';
import { getEffectiveCouchConfig, getCouchConnectionUrl, isCouchConfigured } from '../config/couch-config.js';

let db: DocumentScope<Record<string, unknown>> | null = null;

export function resetCouchDb(): void {
  db = null;
}

export class CouchNotConfiguredError extends Error {
  constructor() {
    super('CouchDB ist nicht konfiguriert. Bitte in der Konfig-UI unter /admin einrichten.');
  }
}

export function getCouchDb(): DocumentScope<Record<string, unknown>> {
  if (!isCouchConfigured()) {
    throw new CouchNotConfiguredError();
  }
  if (!db) {
    const { db: dbName } = getEffectiveCouchConfig();
    const client = nano(getCouchConnectionUrl());
    db = client.db.use(dbName);
  }
  return db;
}

export async function ensureCouchDbExists(): Promise<void> {
  const { db: dbName } = getEffectiveCouchConfig();
  const client = nano(getCouchConnectionUrl());
  try {
    await client.db.get(dbName);
  } catch (err: unknown) {
    const e = err as { statusCode?: number };
    if (e?.statusCode === 404) {
      await client.db.create(dbName);
    } else {
      throw err;
    }
  }
}

export async function isCouchReachable(): Promise<boolean> {
  if (!isCouchConfigured()) return false;
  try {
    const { db: dbName } = getEffectiveCouchConfig();
    const client = nano(getCouchConnectionUrl());
    await client.db.get(dbName);
    return true;
  } catch {
    return false;
  }
}
