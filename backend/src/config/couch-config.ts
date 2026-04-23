import fs from 'fs';
import path from 'path';

const COUCH_CONFIG_PATH = path.join(process.cwd(), 'data', 'couch-config.json');

export interface CouchConfig {
  url: string;
  db: string;
  username?: string;
  password?: string;
}

let cachedConfig: CouchConfig | null | undefined = undefined;

function readFromFile(): CouchConfig | null {
  try {
    const data = fs.readFileSync(COUCH_CONFIG_PATH, 'utf-8');
    const parsed = JSON.parse(data) as { url?: string; db?: string; username?: string; password?: string };
    if (parsed.url && parsed.db) {
      return {
        url: parsed.url,
        db: parsed.db,
        username: parsed.username,
        password: parsed.password,
      };
    }
  } catch {
    // File not found or invalid
  }
  return null;
}

export function getCouchConfig(): CouchConfig | null {
  if (cachedConfig === undefined) {
    cachedConfig = readFromFile();
  }
  return cachedConfig;
}

export function saveCouchConfig(config: CouchConfig): void {
  const dir = path.dirname(COUCH_CONFIG_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(COUCH_CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
  cachedConfig = config;
}

export function isCouchConfigured(): boolean {
  const cfg = getCouchConfig();
  const fromEnv = process.env.COUCH_URL != null && process.env.COUCH_URL !== '' && process.env.COUCH_DB;
  return !!(cfg || fromEnv);
}

export function getEffectiveCouchConfig(): { url: string; db: string; username?: string; password?: string } {
  const file = getCouchConfig();
  if (file) return file;
  return {
    url: process.env.COUCH_URL ?? 'http://localhost:5984',
    db: process.env.COUCH_DB ?? 'safehaccp',
    username: process.env.COUCH_USER,
    password: process.env.COUCH_PASSWORD,
  };
}

/** Normalisiert die CouchDB-URL (z. B. fehlendes http:// ergänzen) */
export function normalizeCouchUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return 'http://localhost:5984';
  if (!/^https?:\/\//i.test(trimmed)) return `http://${trimmed}`;
  return trimmed;
}

/** Erzeugt die Verbindungs-URL inkl. Credentials (falls gesetzt) */
export function getCouchConnectionUrl(): string {
  const cfg = getEffectiveCouchConfig();
  const baseUrl = normalizeCouchUrl(cfg.url);
  if (!cfg.username && !cfg.password) return baseUrl;
  try {
    const u = new URL(baseUrl);
    if (cfg.username) u.username = cfg.username;
    if (cfg.password) u.password = cfg.password;
    return u.toString();
  } catch {
    return baseUrl;
  }
}
