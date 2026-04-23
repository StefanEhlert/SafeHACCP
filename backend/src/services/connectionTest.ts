import fs from 'fs';
import path from 'path';
import mysql from 'mysql2/promise';
import nano from 'nano';

export type ConnectionType =
  | 'mariadb'
  | 'mysql'
  | 'postgresql'
  | 'couchdb'
  | 'mongodb'
  | 'json'
  | 'xml'
  | 'excel';

export interface ConnectionParams {
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  url?: string;
  db?: string;
  username?: string;
  path?: string;
  ssl?: boolean;
}

export interface TestResult {
  success: boolean;
  message?: string;
}

async function testMariaDb(params: ConnectionParams): Promise<TestResult> {
  const host = (params.host ?? 'localhost').trim();
  const port = params.port ?? 3306;
  const user = (params.user ?? '').trim();
  const database = (params.database ?? '').trim();
  if (!user || !database) {
    return { success: false, message: 'Benutzer und Datenbank sind erforderlich' };
  }
  try {
    const conn = await mysql.createConnection({
      host,
      port,
      user,
      password: params.password ?? '',
      database,
      connectTimeout: 5000,
    });
    await conn.ping();
    await conn.end();
    return { success: true };
  } catch (err) {
    return { success: false, message: err instanceof Error ? err.message : 'Verbindung fehlgeschlagen' };
  }
}

async function testPostgresql(params: ConnectionParams): Promise<TestResult> {
  try {
    const { default: pg } = await import('pg');
    const pool = new pg.Client({
      host: (params.host ?? 'localhost').trim(),
      port: params.port ?? 5432,
      user: (params.user ?? '').trim(),
      password: params.password ?? '',
      database: (params.database ?? 'postgres').trim(),
      ssl: params.ssl ? { rejectUnauthorized: false } : false,
      connectionTimeoutMillis: 5000,
    });
    await pool.connect();
    await pool.query('SELECT 1');
    await pool.end();
    return { success: true };
  } catch (err) {
    return { success: false, message: err instanceof Error ? err.message : 'Verbindung fehlgeschlagen' };
  }
}

function normalizeUrl(url: string): string {
  const t = (url ?? '').trim();
  if (!t) return 'http://localhost:5984';
  if (!/^https?:\/\//i.test(t)) return `http://${t}`;
  return t;
}

async function testCouchdb(params: ConnectionParams): Promise<TestResult> {
  let baseUrl = normalizeUrl(params.url ?? '');
  const dbName = (params.db ?? 'safehaccp').trim();
  if (!dbName) return { success: false, message: 'Datenbankname erforderlich' };
  if (params.username || params.password) {
    try {
      const u = new URL(baseUrl);
      if (params.username) u.username = params.username;
      if (params.password) u.password = params.password;
      baseUrl = u.toString();
    } catch {
      baseUrl = baseUrl.replace(/^(\w+:\/\/)/, `$1${params.username ?? ''}:${params.password ?? ''}@`);
    }
  }
  try {
    const client = nano(baseUrl);
    await client.db.get(dbName);
    return { success: true };
  } catch (err) {
    const e = err as { statusCode?: number; message?: string };
    if (e?.statusCode === 404) {
      return { success: true, message: 'Datenbank existiert noch nicht (wird bei Nutzung angelegt)' };
    }
    return { success: false, message: err instanceof Error ? err.message : 'Verbindung fehlgeschlagen' };
  }
}

async function testMongodb(params: ConnectionParams): Promise<TestResult> {
  try {
    const { MongoClient } = await import('mongodb');
    const uri = (params.url ?? 'mongodb://localhost:27017').trim();
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
    await client.connect();
    await client.db().command({ ping: 1 });
    await client.close();
    return { success: true };
  } catch (err) {
    return { success: false, message: err instanceof Error ? err.message : 'Verbindung fehlgeschlagen' };
  }
}

function resolveFilePath(filePath: string): string {
  const p = (filePath ?? '').trim();
  if (!p) return '';
  if (path.isAbsolute(p)) return p;
  return path.resolve(process.cwd(), p);
}

async function testFileAccess(params: ConnectionParams, exts: string[]): Promise<TestResult> {
  const rawPath = (params.path ?? '').trim();
  if (!rawPath) return { success: false, message: 'Dateipfad erforderlich' };
  const fullPath = resolveFilePath(rawPath);
  try {
    await fs.promises.access(fullPath, fs.constants.R_OK);
    const stat = await fs.promises.stat(fullPath);
    if (!stat.isFile()) return { success: false, message: 'Pfad verweist nicht auf eine Datei' };
    const lower = fullPath.toLowerCase();
    const hasExt = exts.some((e) => lower.endsWith(e));
    if (!hasExt && exts.length === 1) {
      return { success: true, message: `Datei ist lesbar (nicht .${exts[0]})` };
    }
    return { success: true };
  } catch (err) {
    const e = err as NodeJS.ErrnoException;
    if (e?.code === 'ENOENT') return { success: false, message: 'Datei nicht gefunden' };
    if (e?.code === 'EACCES') return { success: false, message: 'Kein Lese-Zugriff auf die Datei' };
    return { success: false, message: err instanceof Error ? err.message : 'Zugriff fehlgeschlagen' };
  }
}

export async function testConnection(
  type: ConnectionType,
  params: ConnectionParams
): Promise<TestResult> {
  switch (type) {
    case 'mariadb':
    case 'mysql':
      return testMariaDb(params);
    case 'postgresql':
      return testPostgresql(params);
    case 'couchdb':
      return testCouchdb(params);
    case 'mongodb':
      return testMongodb(params);
    case 'json':
      return testFileAccess(params, ['.json']);
    case 'xml':
      return testFileAccess(params, ['.xml']);
    case 'excel':
      return testFileAccess(params, ['.xlsx', '.xls']);
    default:
      return { success: false, message: `Unbekannter Typ: ${type}` };
  }
}
