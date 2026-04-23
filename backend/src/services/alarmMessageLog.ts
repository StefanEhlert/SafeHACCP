import { getCouchDb } from './couch.js';

const LOG_DOC_ID = 'alarm-message-log';
const MAX_ENTRIES = 200;

export interface AlarmMessageEntry {
  routeId: string;
  sentAt: string;
  title: string;
  message: string;
}

interface AlarmMessageLogDoc {
  _id: string;
  _rev?: string;
  entries: AlarmMessageEntry[];
}

async function getLogDoc(): Promise<AlarmMessageLogDoc> {
  const db = getCouchDb();
  try {
    return (await db.get(LOG_DOC_ID)) as unknown as AlarmMessageLogDoc;
  } catch (err: unknown) {
    const e = err as { statusCode?: number };
    if (e?.statusCode === 404) return { _id: LOG_DOC_ID, entries: [] };
    throw err;
  }
}

export async function addAlarmMessage(entry: AlarmMessageEntry): Promise<void> {
  const doc = await getLogDoc();
  doc.entries = [entry, ...(doc.entries ?? [])].slice(0, MAX_ENTRIES);
  await getCouchDb().insert(doc as unknown as Record<string, unknown>);
}

export async function getAlarmMessages(routeId: string): Promise<AlarmMessageEntry[]> {
  const doc = await getLogDoc();
  return (doc.entries ?? []).filter((e) => e.routeId === routeId);
}
