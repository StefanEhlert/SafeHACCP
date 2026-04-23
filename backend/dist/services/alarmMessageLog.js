import { getCouchDb } from './couch.js';
const LOG_DOC_ID = 'alarm-message-log';
const MAX_ENTRIES = 200;
async function getLogDoc() {
    const db = getCouchDb();
    try {
        return (await db.get(LOG_DOC_ID));
    }
    catch (err) {
        const e = err;
        if (e?.statusCode === 404)
            return { _id: LOG_DOC_ID, entries: [] };
        throw err;
    }
}
export async function addAlarmMessage(entry) {
    const doc = await getLogDoc();
    doc.entries = [entry, ...(doc.entries ?? [])].slice(0, MAX_ENTRIES);
    await getCouchDb().insert(doc);
}
export async function getAlarmMessages(routeId) {
    const doc = await getLogDoc();
    return (doc.entries ?? []).filter((e) => e.routeId === routeId);
}
//# sourceMappingURL=alarmMessageLog.js.map