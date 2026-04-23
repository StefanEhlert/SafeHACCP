import mysql from 'mysql2/promise';
import { getCouchDb } from './couch.js';

export const BATTERY_SUFFIX = '_batterie';

interface DbConnection {
  id: string;
  type: string;
  params: { host?: string; port?: number; user?: string; password?: string; database?: string };
}

async function getConfigDoc(): Promise<{ connections?: DbConnection[] }> {
  const db = getCouchDb();
  try {
    const doc = (await db.get('config')) as { connections?: DbConnection[] };
    return doc;
  } catch (err: unknown) {
    const e = err as { statusCode?: number };
    if (e?.statusCode === 404) return {};
    throw err;
  }
}

export async function getTablesForConnection(connectionId: string): Promise<string[]> {
  const doc = await getConfigDoc();
  const conn = doc.connections?.find((c) => c.id === connectionId);
  if (!conn) return [];
  if (conn.type !== 'mariadb' && conn.type !== 'mysql') return [];

  const { host, port, user, password, database } = conn.params;
  const client = await mysql.createConnection({
    host: (host ?? 'localhost').trim(),
    port: port ?? 3306,
    user: (user ?? '').trim(),
    password: password ?? '',
    database: (database ?? '').trim(),
    connectTimeout: 5000,
  });
  try {
    const [rows] = await client.query('SHOW TABLES');
    const key = `Tables_in_${(database ?? '').trim()}`;
    return (rows as Record<string, string>[]).map((r) => r[key]).filter(Boolean);
  } finally {
    await client.end();
  }
}

export async function getColumnsForTable(
  connectionId: string,
  tableName: string
): Promise<string[]> {
  const doc = await getConfigDoc();
  const conn = doc.connections?.find((c) => c.id === connectionId);
  if (!conn) return [];
  if (conn.type !== 'mariadb' && conn.type !== 'mysql') return [];

  const { host, port, user, password, database } = conn.params;
  const client = await mysql.createConnection({
    host: (host ?? 'localhost').trim(),
    port: port ?? 3306,
    user: (user ?? '').trim(),
    password: password ?? '',
    database: (database ?? '').trim(),
    connectTimeout: 5000,
  });
  try {
    const [rows] = await client.query('SHOW COLUMNS FROM ??', [tableName]);
    return (rows as { Field: string }[]).map((r) => r.Field);
  } finally {
    await client.end();
  }
}

interface DataChannel {
  id: string;
  name?: string;
  connectionId: string;
  tableName?: string;
  timestampColumn?: string;
  valueColumn?: string;
  /** Offset für Temperaturkanäle (wird zu value addiert bei Auslieferung) */
  offset?: number;
}

export type ChannelType = 'temperature' | 'other';

export interface MergedChannel {
  id: string;
  name: string;
  type: ChannelType;
  offset: number;
  batteryValue: number | null;
  aktDurchschnitt: number | null;
}

function isBatteryChannel(name: string): boolean {
  return typeof name === 'string' && name.endsWith(BATTERY_SUFFIX);
}

export async function getChannels(): Promise<DataChannel[]> {
  const db = getCouchDb();
  try {
    const doc = (await db.get('config')) as { channels?: DataChannel[] };
    return doc.channels ?? [];
  } catch {
    return [];
  }
}

/** Aktualisiert den Offset eines Kanals in der Config. */
export async function updateChannelOffset(channelId: string, offset: number): Promise<boolean> {
  const db = getCouchDb();
  try {
    const doc = (await db.get('config')) as { _id: string; _rev?: string; channels?: DataChannel[] };
    const channels = doc.channels ?? [];
    const idx = channels.findIndex((c) => c.id === channelId);
    if (idx < 0) return false;
    channels[idx] = { ...channels[idx], offset };
    doc.channels = channels;
    await db.insert(doc as Record<string, unknown>);
    return true;
  } catch {
    return false;
  }
}

/** Prüft ob ein Kanal ein Temperaturkanal ist (Value enthält Zahlen). */
async function detectChannelType(channel: DataChannel): Promise<ChannelType> {
  if (!channel.tableName || !channel.timestampColumn || !channel.valueColumn) return 'other';

  const doc = await getConfigDoc();
  const conn = doc.connections?.find((c) => c.id === channel.connectionId);
  if (!conn || (conn.type !== 'mariadb' && conn.type !== 'mysql')) return 'other';

  const { host, port, user, password, database } = conn.params;
  try {
    const client = await mysql.createConnection({
      host: (host ?? 'localhost').trim(),
      port: port ?? 3306,
      user: (user ?? '').trim(),
      password: password ?? '',
      database: (database ?? '').trim(),
      connectTimeout: 5000,
    });
    try {
      const sql = `SELECT ?? as v FROM ?? ORDER BY ?? DESC LIMIT 1`;
      const [rows] = await client.query(sql, [
        channel.valueColumn,
        channel.tableName,
        channel.timestampColumn,
      ]);
      const row = (rows as { v?: unknown }[])[0];
      const val = row?.v;
      if (val != null && typeof val === 'number' && !Number.isNaN(val)) return 'temperature';
      if (val != null && typeof val === 'string' && !Number.isNaN(Number(val))) return 'temperature';
      return 'other';
    } finally {
      await client.end();
    }
  } catch {
    return 'other';
  }
}

/**
 * Liefert die Kanalliste für die Temperaturen-API.
 * Kanäle mit _batterie werden mit dem Hauptkanal zusammengeführt.
 * Typisierung: Zahlenwerte → Temperaturkanal.
 * Durchschnitt nur für Temperaturkanäle, Batteriestatus wenn Sekundärkanal existiert.
 */
export async function getChannelsList(): Promise<MergedChannel[]> {
  const channels = await getChannels();
  const mainChannels = channels.filter((c) => {
    const n = c.name ?? c.id;
    return !isBatteryChannel(n);
  });

  const result: MergedChannel[] = [];

  for (const main of mainChannels) {
    const mainName = main.name ?? main.id;
    const batteryChannel = channels.find((c) => (c.name ?? c.id) === mainName + BATTERY_SUFFIX);

    // Typ vor Durchschnitt prüfen
    const type = await detectChannelType(main);

    let aktDurchschnitt: number | null = null;
    if (type === 'temperature') {
      aktDurchschnitt = await getAvgLast5Days(main.id);
    }

    let batteryValue: number | null = null;
    if (batteryChannel) {
      batteryValue = await getBatteryValueFromChannel(batteryChannel.id);
    }

    const offset = main.offset ?? 0;

    result.push({
      id: main.id,
      name: mainName,
      type,
      offset,
      batteryValue,
      aktDurchschnitt,
    });
  }

  return result;
}

/**
 * Für Batterie-Anzeige: Kleinster Wert (ungleich 0/null) aus den letzten 10 Datensätzen
 * des angegebenen Kanals. Erwartet die ID des _batterie-Kanals.
 */
export async function getBatteryValueFromChannel(channelId: string): Promise<number | null> {
  const channels = await getChannels();
  const channel = channels.find((c) => c.id === channelId);
  if (!channel?.tableName || !channel?.timestampColumn || !channel?.valueColumn) return null;

  const doc = await getConfigDoc();
  const conn = doc.connections?.find((c) => c.id === channel.connectionId);
  if (!conn || (conn.type !== 'mariadb' && conn.type !== 'mysql')) return null;

  const { host, port, user, password, database } = conn.params;
  const client = await mysql.createConnection({
    host: (host ?? 'localhost').trim(),
    port: port ?? 3306,
    user: (user ?? '').trim(),
    password: password ?? '',
    database: (database ?? '').trim(),
    connectTimeout: 5000,
  });
  try {
    const sql = `SELECT ?? as v FROM ?? ORDER BY ?? DESC LIMIT 10`;
    const [rows] = await client.query(sql, [
      channel.valueColumn,
      channel.tableName,
      channel.timestampColumn,
    ]);
    const values = (rows as { v?: number | null }[])
      .map((r) => r?.v)
      .filter((v): v is number => typeof v === 'number' && v !== 0 && !Number.isNaN(v));
    if (values.length === 0) return null;
    return Math.min(...values);
  } catch {
    return null;
  } finally {
    await client.end();
  }
}

/**
 * Liefert den letzten Batteriewert inkl. Zeitstempel (für Alarm-Trigger).
 * Erwartet die ID des _batterie-Kanals. Wert 0 wird nicht zurückgegeben.
 */
export async function getLastBatteryReadingWithTimestamp(
  batteryChannelId: string
): Promise<{ value: number; timestamp: string } | null> {
  const data = await getRecentChannelData(batteryChannelId, 1);
  if (data.length === 0) return null;
  const row = data[0];
  const val = row.value;
  if (typeof val !== 'number' || val === 0 || Number.isNaN(val)) return null;
  return { value: val, timestamp: row.timestamp };
}

/**
 * Liefert den Batteriestatus für einen Kanal. Bei Hauptkanal-ID wird der
 * zugehörige _batterie-Kanal ermittelt und dessen Wert zurückgegeben.
 */
export async function getBatteryValueForChannel(channelId: string): Promise<number | null> {
  const channels = await getChannels();
  const channel = channels.find((c) => c.id === channelId);
  if (!channel) return null;
  const name = channel.name ?? channel.id;
  if (isBatteryChannel(name)) {
    return getBatteryValueFromChannel(channelId);
  }
  const batteryChannel = channels.find((c) => (c.name ?? c.id) === name + BATTERY_SUFFIX);
  if (!batteryChannel) return null;
  return getBatteryValueFromChannel(batteryChannel.id);
}

async function getLastChannelValueRaw(channelId: string): Promise<number | null> {
  const channels = await getChannels();
  const channel = channels.find((c) => c.id === channelId);
  if (!channel?.tableName || !channel?.timestampColumn || !channel?.valueColumn) return null;

  const doc = await getConfigDoc();
  const conn = doc.connections?.find((c) => c.id === channel.connectionId);
  if (!conn || (conn.type !== 'mariadb' && conn.type !== 'mysql')) return null;

  const { host, port, user, password, database } = conn.params;
  const client = await mysql.createConnection({
    host: (host ?? 'localhost').trim(),
    port: port ?? 3306,
    user: (user ?? '').trim(),
    password: password ?? '',
    database: (database ?? '').trim(),
    connectTimeout: 5000,
  });
  try {
    const sql = `SELECT ?? as v FROM ?? ORDER BY ?? DESC LIMIT 1`;
    const [rows] = await client.query(sql, [
      channel.valueColumn,
      channel.tableName,
      channel.timestampColumn,
    ]);
    const row = (rows as { v?: number }[])[0];
    const val = row?.v;
    return typeof val === 'number' ? val : null;
  } catch {
    return null;
  } finally {
    await client.end();
  }
}

/** Liefert den letzten Wert; für Temperaturkanäle wird der Offset addiert. */
export async function getLastChannelValue(channelId: string): Promise<number | null> {
  const raw = await getLastChannelValueRaw(channelId);
  if (raw == null) return null;
  const channel = (await getChannels()).find((c) => c.id === channelId);
  if (!channel) return raw;
  const type = await detectChannelType(channel);
  const offset = channel.offset ?? 0;
  return type === 'temperature' ? raw + offset : raw;
}

function toIsoTimestamp(val: unknown): string | null {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }
  return null;
}

export async function getLastChannelTimestamp(channelId: string): Promise<string | null> {
  const channels = await getChannels();
  const channel = channels.find((c) => c.id === channelId);
  if (!channel?.tableName || !channel?.timestampColumn) return null;

  const doc = await getConfigDoc();
  const conn = doc.connections?.find((c) => c.id === channel.connectionId);
  if (!conn || (conn.type !== 'mariadb' && conn.type !== 'mysql')) return null;

  const { host, port, user, password, database } = conn.params;
  const client = await mysql.createConnection({
    host: (host ?? 'localhost').trim(),
    port: port ?? 3306,
    user: (user ?? '').trim(),
    password: password ?? '',
    database: (database ?? '').trim(),
    connectTimeout: 5000,
  });
  try {
    const sql = `SELECT ?? as ts FROM ?? ORDER BY ?? DESC LIMIT 1`;
    const [rows] = await client.query(sql, [
      channel.timestampColumn,
      channel.tableName,
      channel.timestampColumn,
    ]);
    const row = (rows as { ts?: unknown }[])[0];
    return toIsoTimestamp(row?.ts);
  } catch {
    return null;
  } finally {
    await client.end();
  }
}

async function getAvgLast5DaysRaw(channelId: string): Promise<number | null> {
  const channels = await getChannels();
  const channel = channels.find((c) => c.id === channelId);
  if (!channel?.tableName || !channel?.timestampColumn || !channel?.valueColumn) return null;

  const doc = await getConfigDoc();
  const conn = doc.connections?.find((c) => c.id === channel.connectionId);
  if (!conn || (conn.type !== 'mariadb' && conn.type !== 'mysql')) return null;

  const { host, port, user, password, database } = conn.params;
  const client = await mysql.createConnection({
    host: (host ?? 'localhost').trim(),
    port: port ?? 3306,
    user: (user ?? '').trim(),
    password: password ?? '',
    database: (database ?? '').trim(),
    connectTimeout: 5000,
  });
  try {
    const sql = `SELECT AVG(??) as avgVal FROM ?? WHERE ?? >= NOW() - INTERVAL 5 DAY`;
    const [rows] = await client.query(sql, [
      channel.valueColumn,
      channel.tableName,
      channel.timestampColumn,
    ]);
    const row = (rows as { avgVal?: number }[])[0];
    const val = row?.avgVal;
    return typeof val === 'number' && !Number.isNaN(val) ? val : null;
  } catch {
    return null;
  } finally {
    await client.end();
  }
}

/** Liefert den Durchschnitt der letzten 5 Tage; nur für Temperaturkanäle, mit Offset. */
export async function getAvgLast5Days(channelId: string): Promise<number | null> {
  const channels = await getChannels();
  const channel = channels.find((c) => c.id === channelId);
  if (!channel) return null;
  const type = await detectChannelType(channel);
  if (type !== 'temperature') return null;
  const raw = await getAvgLast5DaysRaw(channelId);
  if (raw == null) return null;
  const offset = channel.offset ?? 0;
  return raw + offset;
}

export async function getRecentChannelData(
  channelId: string,
  limit: number = 50
): Promise<{ timestamp: string; value: number }[]> {
  const channels = await getChannels();
  const channel = channels.find((c) => c.id === channelId);
  if (!channel?.tableName || !channel?.timestampColumn || !channel?.valueColumn) return [];

  const doc = await getConfigDoc();
  const conn = doc.connections?.find((c) => c.id === channel.connectionId);
  if (!conn || (conn.type !== 'mariadb' && conn.type !== 'mysql')) return [];

  const { host, port, user, password, database } = conn.params;
  const client = await mysql.createConnection({
    host: (host ?? 'localhost').trim(),
    port: port ?? 3306,
    user: (user ?? '').trim(),
    password: password ?? '',
    database: (database ?? '').trim(),
    connectTimeout: 5000,
  });
  try {
    const sql = `SELECT ?? as ts, ?? as v FROM ?? ORDER BY ?? DESC LIMIT ?`;
    const [rows] = await client.query(sql, [
      channel.timestampColumn,
      channel.valueColumn,
      channel.tableName,
      channel.timestampColumn,
      Math.min(limit, 200),
    ]);
    const type = await detectChannelType(channel);
    const offset = channel.offset ?? 0;
    return (rows as { ts?: unknown; v?: number }[]).map((r) => {
      const ts = toIsoTimestamp(r?.ts) ?? '';
      let val = typeof r?.v === 'number' ? r.v : 0;
      if (type === 'temperature') val += offset;
      return { timestamp: ts, value: val };
    });
  } catch {
    return [];
  } finally {
    await client.end();
  }
}

/** Liefert alle Datumsstrings (YYYY-MM-DD), für die Quelldaten existieren. */
export async function getAvailableDatesInSource(channelId: string): Promise<string[]> {
  const channels = await getChannels();
  const channel = channels.find((c) => c.id === channelId);
  if (!channel?.tableName || !channel?.timestampColumn) return [];

  const doc = await getConfigDoc();
  const conn = doc.connections?.find((c) => c.id === channel.connectionId);
  if (!conn || (conn.type !== 'mariadb' && conn.type !== 'mysql')) return [];

  const { host, port, user, password, database } = conn.params;
  const client = await mysql.createConnection({
    host: (host ?? 'localhost').trim(),
    port: port ?? 3306,
    user: (user ?? '').trim(),
    password: password ?? '',
    database: (database ?? '').trim(),
    connectTimeout: 5000,
  });
  try {
    const sql = `SELECT DISTINCT DATE(??) as d FROM ?? ORDER BY d`;
    console.info(`[channel-daily] Quelle abfragen: Kanal=${channelId} Tabelle=${channel.tableName} (verfügbare Datumsstrings)`);
    const [rows] = await client.query(sql, [channel.timestampColumn, channel.tableName]);
    return (rows as { d?: unknown }[]).map((r) => {
      const d = r?.d;
      if (d instanceof Date) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      }
      if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
      return '';
    }).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));
  } catch {
    return [];
  } finally {
    await client.end();
  }
}

/** Liefert Temperaturdaten eines Kanals für einen Zeitraum (inkl. from/to). */
export async function getChannelDataInRange(
  channelId: string,
  fromDate: Date,
  toDate: Date
): Promise<{ timestamp: string; value: number }[]> {
  const channels = await getChannels();
  const channel = channels.find((c) => c.id === channelId);
  if (!channel?.tableName || !channel?.timestampColumn || !channel?.valueColumn) return [];

  const doc = await getConfigDoc();
  const conn = doc.connections?.find((c) => c.id === channel.connectionId);
  if (!conn || (conn.type !== 'mariadb' && conn.type !== 'mysql')) return [];

  const { host, port, user, password, database } = conn.params;
  const client = await mysql.createConnection({
    host: (host ?? 'localhost').trim(),
    port: port ?? 3306,
    user: (user ?? '').trim(),
    password: password ?? '',
    database: (database ?? '').trim(),
    connectTimeout: 5000,
  });
  try {
    const fromStr = fromDate.toISOString().slice(0, 19).replace('T', ' ');
    const toStr = toDate.toISOString().slice(0, 19).replace('T', ' ');
    const sql = `SELECT ?? as ts, ?? as v FROM ?? WHERE ?? >= ? AND ?? <= ? ORDER BY ?? ASC`;
    console.info(`[channel-daily] MariaDB-Abfrage (getChannelDataInRange): Kanal=${channelId} Tabelle=${channel.tableName} Zeitraum ${fromStr} bis ${toStr}`);
    const [rows] = await client.query(sql, [
      channel.timestampColumn,
      channel.valueColumn,
      channel.tableName,
      channel.timestampColumn,
      fromStr,
      channel.timestampColumn,
      toStr,
      channel.timestampColumn,
    ]);
    const type = await detectChannelType(channel);
    const offset = channel.offset ?? 0;
    const rowArray = rows as { ts?: unknown; v?: number }[];
    console.info(`[channel-daily] MariaDB-Abfrage: Kanal=${channelId} → ${rowArray.length} Zeilen`);
    return rowArray.map((r) => {
      const ts = toIsoTimestamp(r?.ts) ?? '';
      let val = typeof r?.v === 'number' ? r.v : 0;
      if (type === 'temperature') val += offset;
      return { timestamp: ts, value: val };
    });
  } catch {
    return [];
  } finally {
    await client.end();
  }
}
