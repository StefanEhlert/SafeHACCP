import { getCouchDb } from './couch.js';
import {
  getChannelsList,
  getChannelDataInRange,
  getBatteryValueForChannel,
  getAvailableDatesInSource,
} from './connectionMeta.js';

const DOC_PREFIX = 'channel-daily-';

export type ReinigungArt = 'MHD-Kontrolle' | 'Gereinigt' | 'Desinfiziert' | 'Generalreinigung';

export interface DayRecord {
  lastTimestamp: string | null;
  battery: number | null;
  mp1: number | null;
  mp2: number | null;
  mp3: number | null;
  mp4: number | null;
  mp5: number | null;
  mp6: number | null;
  mp7: number | null;
  mp8: number | null;
  comment: string;
  reinigung: ReinigungArt | null;
}

/** Ein Dokument pro Kanal – alle Tagesdaten gebündelt. */
export interface ChannelBundledDoc {
  _id: string;
  _rev?: string;
  channelId: string;
  channelName: string;
  days: Record<string, DayRecord>;
  lastSync: string;
}

/** Flaches Record für API-Kompatibilität (date + DayRecord). */
export interface ChannelDailyDoc {
  channelId: string;
  date: string;
  lastTimestamp: string | null;
  battery: number | null;
  mp1: number | null;
  mp2: number | null;
  mp3: number | null;
  mp4: number | null;
  mp5: number | null;
  mp6: number | null;
  mp7: number | null;
  mp8: number | null;
  comment: string;
  reinigung: ReinigungArt | null;
}

function toDocId(channelId: string): string {
  const safe = channelId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${DOC_PREFIX}${safe}`;
}

function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function countNonNullMps(day: DayRecord): number {
  let n = 0;
  for (let i = 1; i <= 8; i++) {
    const key = `mp${i}` as keyof DayRecord;
    const v = day[key];
    if (v != null && typeof v === 'number' && !Number.isNaN(v)) n++;
  }
  return n;
}

function computeMesspunkte8(rows: { timestamp: string; value: number }[], dateStr: string): (number | null)[] {
  const [y, m, d] = dateStr.split('-').map(Number);
  const result: (number | null)[] = [];
  const dayStart = Date.UTC(y, m - 1, d, 0, 0, 0, 0);
  const n = 8;
  const intervalMs = (24 * 60 * 60 * 1000) / n;

  for (let i = 0; i < n; i++) {
    const intervalStart = dayStart + i * intervalMs;
    const intervalEnd = dayStart + (i + 1) * intervalMs - 1;
    const inInterval = rows.filter((r) => {
      const t = new Date(r.timestamp).getTime();
      return t >= intervalStart && t <= intervalEnd;
    });
    if (inInterval.length === 0) {
      result.push(null);
    } else {
      const sum = inInterval.reduce((a, x) => a + x.value, 0);
      result.push(Math.round(sum / inInterval.length * 10) / 10);
    }
  }
  return result;
}

async function getOrCreateBundledDoc(channelId: string, channelName: string): Promise<ChannelBundledDoc> {
  const db = getCouchDb();
  const docId = toDocId(channelId);

  try {
    const doc = (await db.get(docId)) as unknown as ChannelBundledDoc;
    return doc;
  } catch (err: unknown) {
    const e = err as { statusCode?: number };
    if (e?.statusCode !== 404) throw err;
  }

  const newDoc: ChannelBundledDoc = {
    _id: docId,
    channelId,
    channelName,
    days: {},
    lastSync: new Date().toISOString(),
  };
  await db.insert(newDoc as unknown as Record<string, unknown>);
  return newDoc;
}

async function saveBundledDoc(doc: ChannelBundledDoc): Promise<void> {
  await getCouchDb().insert(doc as unknown as Record<string, unknown>);
}

export async function aggregateChannelDay(channelId: string, date: Date): Promise<DayRecord | null> {
  const list = await getChannelsList();
  const ch = list.find((c) => c.id === channelId);
  if (!ch || ch.type !== 'temperature') return null;

  const fromDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0));
  const toDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999));

  const rows = await getChannelDataInRange(channelId, fromDate, toDate);
  const battery = await getBatteryValueForChannel(channelId);

  const mps = computeMesspunkte8(rows, toDateStr(date));
  const lastRow = rows.length > 0 ? rows[rows.length - 1] : null;

  const doc = await getOrCreateBundledDoc(channelId, ch.name);
  const existingDay = doc.days[toDateStr(date)];

  const record: DayRecord = {
    lastTimestamp: lastRow?.timestamp ?? null,
    battery,
    mp1: mps[0] ?? null,
    mp2: mps[1] ?? null,
    mp3: mps[2] ?? null,
    mp4: mps[3] ?? null,
    mp5: mps[4] ?? null,
    mp6: mps[5] ?? null,
    mp7: mps[6] ?? null,
    mp8: mps[7] ?? null,
    comment: existingDay?.comment ?? '',
    reinigung: existingDay?.reinigung ?? null,
  };

  doc.days = { ...doc.days, [toDateStr(date)]: record };
  doc.lastSync = new Date().toISOString();
  await saveBundledDoc(doc);
  return record;
}

export async function getChannelDaily(channelId: string, dateStr: string): Promise<ChannelDailyDoc | null> {
  const db = getCouchDb();
  try {
    const doc = (await db.get(toDocId(channelId))) as unknown as ChannelBundledDoc;
    const day = doc.days?.[dateStr];
    if (!day) return null;
    return {
      channelId: doc.channelId,
      date: dateStr,
      ...day,
    };
  } catch (err: unknown) {
    const e = err as { statusCode?: number };
    if (e?.statusCode === 404) return null;
    throw err;
  }
}

export async function getChannelDailyRange(
  channelId: string,
  from: string,
  to: string
): Promise<ChannelDailyDoc[]> {
  const db = getCouchDb();
  try {
    const doc = (await db.get(toDocId(channelId))) as unknown as ChannelBundledDoc;
    const result: ChannelDailyDoc[] = [];
    const dates = Object.keys(doc.days ?? {}).filter((d) => d >= from && d <= to).sort();
    for (const dateStr of dates) {
      const day = doc.days[dateStr];
      if (day) {
        result.push({
          channelId: doc.channelId,
          date: dateStr,
          ...day,
        });
      }
    }
    return result;
  } catch (err: unknown) {
    const e = err as { statusCode?: number };
    if (e?.statusCode === 404) return [];
    throw err;
  }
}

/** Rohdaten kommen weiterhin aus der Quelldatenbank (MariaDB) – keine Speicherung in CouchDB. */
export async function getRawDataForDay(channelId: string, dateStr: string): Promise<{ timestamp: string; value: number }[]> {
  console.info(`[channel-daily] Diagramm-Rohdaten: Abfrage Kanal=${channelId} Datum=${dateStr} → Quelle: MariaDB`);
  const [y, m, d] = dateStr.split('-').map(Number);
  const fromDate = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  const toDate = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999));
  const rows = await getChannelDataInRange(channelId, fromDate, toDate);
  console.info(`[channel-daily] Diagramm-Rohdaten: Kanal=${channelId} Datum=${dateStr} → ${rows.length} Zeilen aus MariaDB`);
  return rows;
}

export async function updateChannelDaily(
  channelId: string,
  dateStr: string,
  data: { comment?: string; reinigung?: ReinigungArt | null }
): Promise<ChannelDailyDoc | null> {
  const doc = await (async () => {
    const db = getCouchDb();
    try {
      return (await db.get(toDocId(channelId))) as unknown as ChannelBundledDoc;
    } catch (err: unknown) {
      const e = err as { statusCode?: number };
      if (e?.statusCode === 404) return null;
      throw err;
    }
  })();
  if (!doc || !doc.days[dateStr]) return null;

  const day = doc.days[dateStr];
  if (data.comment !== undefined) day.comment = data.comment;
  if (data.reinigung !== undefined) day.reinigung = data.reinigung;
  doc.days = { ...doc.days, [dateStr]: day };
  doc.lastSync = new Date().toISOString();
  await saveBundledDoc(doc);

  return {
    channelId: doc.channelId,
    date: dateStr,
    ...day,
  };
}

export async function getTemperatureChannelIds(): Promise<string[]> {
  const list = await getChannelsList();
  return list.filter((c) => c.type === 'temperature').map((c) => c.id);
}

/** Vergleicht Quelldaten mit CouchDB und liefert fehlende Datumsstrings. */
export async function getMissingDatesForChannel(channelId: string): Promise<string[]> {
  const [sourceDates, doc] = await Promise.all([
    getAvailableDatesInSource(channelId).then((dates) => {
      if (dates.length > 0) {
        console.info(`[channel-daily] Datumsabgleich: Kanal=${channelId} → ${dates.length} Tage in MariaDB (${dates[0]} bis ${dates[dates.length - 1]})`);
      }
      return dates;
    }),
    (async () => {
      const db = getCouchDb();
      try {
        return (await db.get(toDocId(channelId))) as unknown as ChannelBundledDoc;
      } catch (err: unknown) {
        const e = err as { statusCode?: number };
        if (e?.statusCode === 404) return null;
        throw err;
      }
    })(),
  ]);

  const storedDates = new Set(Object.keys(doc?.days ?? {}));
  return sourceDates.filter((d) => !storedDates.has(d));
}

/** Liefert alle Datumsstrings, die aggregiert werden müssen: fehlende Tage + Tage mit weniger als 8 Messpunkten. */
export async function getDatesToAggregate(channelId: string): Promise<string[]> {
  const [sourceDates, doc] = await Promise.all([
    getAvailableDatesInSource(channelId).then((dates) => {
      if (dates.length > 0) {
        console.info(`[channel-daily] Datumsabgleich: Kanal=${channelId} → ${dates.length} Tage in MariaDB (${dates[0]} bis ${dates[dates.length - 1]})`);
      }
      return dates;
    }),
    (async () => {
      const db = getCouchDb();
      try {
        return (await db.get(toDocId(channelId))) as unknown as ChannelBundledDoc;
      } catch (err: unknown) {
        const e = err as { statusCode?: number };
        if (e?.statusCode === 404) return null;
        throw err;
      }
    })(),
  ]);

  const sourceSet = new Set(sourceDates);
  const toAggregate = new Set<string>();

  for (const d of sourceDates) {
    if (!doc?.days?.[d]) toAggregate.add(d);
  }

  for (const dateStr of Object.keys(doc?.days ?? {})) {
    const day = doc!.days[dateStr];
    if (!day || countNonNullMps(day) < 8) {
      if (sourceSet.has(dateStr)) toAggregate.add(dateStr);
    }
  }

  return [...toAggregate].sort();
}

/** Startet bei Backend-Start: Vollabgleich pro Kanal, aggregiert fehlende Tage und Tage mit < 8 Messpunkten. */
export async function runFullSync(): Promise<{ channelId: string; channelName: string; aggregated: number; totalInSource: number }[]> {
  console.info('[channel-daily] Vollabgleich: Start – fehlende und unvollständige Tage (< 8 Messpunkte) abrufen.');
  const list = await getChannelsList();
  const tempChannels = list.filter((c) => c.type === 'temperature');
  console.info(`[channel-daily] Vollabgleich: ${tempChannels.length} Temperaturkanäle gefunden`);
  const results: { channelId: string; channelName: string; aggregated: number; totalInSource: number }[] = [];

  for (const ch of tempChannels) {
    try {
      const toAggregate = await getDatesToAggregate(ch.id);
      const totalInSource = (await getAvailableDatesInSource(ch.id)).length;

      let aggregated = 0;
      for (const dateStr of toAggregate) {
        const [y, m, d] = dateStr.split('-').map(Number);
        const date = new Date(Date.UTC(y, m - 1, d));
        await aggregateChannelDay(ch.id, date);
        aggregated++;
      }

      console.info(`[channel-daily] Vollabgleich: Kanal="${ch.name}" (${ch.id}) – ${totalInSource} Tage in Quelle, ${aggregated} neu aggregiert`);
      results.push({
        channelId: ch.id,
        channelName: ch.name,
        aggregated,
        totalInSource,
      });
    } catch (err) {
      console.error(`[channel-daily] Vollabgleich fehlgeschlagen für ${ch.name ?? ch.id}:`, err);
    }
  }

  return results;
}

/** Nur neuere Datensätze – nach Vollabgleich: prüft nur die letzten N Tage. */
const RECENT_DAYS = 3;

export async function runIncrementalSync(): Promise<{ channelId: string; aggregated: number }[]> {
  const ids = await getTemperatureChannelIds();
  const today = toDateStr(new Date());
  const results: { channelId: string; aggregated: number }[] = [];

  const recentDates: string[] = [];
  const end = new Date(today + 'T12:00:00Z');
  for (let i = 0; i < RECENT_DAYS; i++) {
    const d = new Date(end);
    d.setUTCDate(d.getUTCDate() - i);
    recentDates.push(toDateStr(d));
  }

  for (const channelId of ids) {
    try {
      const allToAggregate = await getDatesToAggregate(channelId);
      const toAggregate = allToAggregate.filter((d) => recentDates.includes(d));

      let count = 0;
      for (const dateStr of toAggregate) {
        const [y, m, d] = dateStr.split('-').map(Number);
        const date = new Date(Date.UTC(y, m - 1, d));
        await aggregateChannelDay(channelId, date);
        count++;
      }
      results.push({ channelId, aggregated: count });
    } catch (err) {
      console.error(`[channel-daily] Incremental sync failed for ${channelId}:`, err);
    }
  }

  return results;
}

