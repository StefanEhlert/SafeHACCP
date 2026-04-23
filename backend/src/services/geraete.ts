import { getCouchDb } from './couch.js';

export interface Kuehlgeraet {
  id: string;
  bezeichnung: string;
  standort: string;
  channelId: string | null;
  aktDurchschnitt: number | null;
  sollTemp: number;
  warnTemp: number;
  alarmTemp: number;
  tempOffset: number;
}

const DOC_ID = 'temperatures-geraete';

interface GeraeteDoc {
  _id: string;
  _rev?: string;
  list: Kuehlgeraet[];
}

async function getDoc(): Promise<GeraeteDoc> {
  const db = getCouchDb();
  try {
    return (await db.get(DOC_ID)) as unknown as GeraeteDoc;
  } catch (err: unknown) {
    const e = err as { statusCode?: number };
    if (e?.statusCode === 404) {
      return { _id: DOC_ID, list: [] };
    }
    throw err;
  }
}

async function saveDoc(doc: GeraeteDoc): Promise<void> {
  const db = getCouchDb();
  await db.insert(doc as unknown as Record<string, unknown>);
}

export async function listGeraete(): Promise<Kuehlgeraet[]> {
  const doc = await getDoc();
  return doc.list ?? [];
}

export async function createGeraet(data: Omit<Kuehlgeraet, 'id'>): Promise<Kuehlgeraet> {
  const doc = await getDoc();
  const list = doc.list ?? [];
  const id = String(Math.max(0, ...list.map((g) => parseInt(g.id, 10) || 0)) + 1);
  const geraet: Kuehlgeraet = { ...data, id };
  doc.list = [...list, geraet];
  await saveDoc(doc);
  return geraet;
}

export async function updateGeraet(id: string, data: Omit<Kuehlgeraet, 'id'>): Promise<Kuehlgeraet | null> {
  const doc = await getDoc();
  const list = doc.list ?? [];
  const idx = list.findIndex((g) => g.id === id);
  if (idx < 0) return null;
  const geraet: Kuehlgeraet = { ...data, id };
  doc.list = [...list.slice(0, idx), geraet, ...list.slice(idx + 1)];
  await saveDoc(doc);
  return geraet;
}

export async function deleteGeraet(id: string): Promise<boolean> {
  const doc = await getDoc();
  const list = doc.list ?? [];
  const idx = list.findIndex((g) => g.id === id);
  if (idx < 0) return false;
  doc.list = list.filter((g) => g.id !== id);
  await saveDoc(doc);
  return true;
}
