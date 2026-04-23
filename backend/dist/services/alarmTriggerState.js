import { getCouchDb } from './couch.js';
const DOC_ID = 'alarm-trigger-state';
async function getDoc() {
    const db = getCouchDb();
    try {
        return (await db.get(DOC_ID));
    }
    catch (err) {
        const e = err;
        if (e?.statusCode === 404) {
            return { _id: DOC_ID, devices: {} };
        }
        throw err;
    }
}
async function saveDoc(doc) {
    const db = getCouchDb();
    await db.insert(doc);
}
export async function getDeviceTriggerState(deviceId) {
    const doc = await getDoc();
    return doc.devices?.[deviceId] ?? {};
}
export async function updateDeviceTriggerState(deviceId, patch) {
    const doc = await getDoc();
    const current = doc.devices?.[deviceId] ?? {};
    doc.devices = {
        ...(doc.devices ?? {}),
        [deviceId]: { ...current, ...patch },
    };
    await saveDoc(doc);
}
//# sourceMappingURL=alarmTriggerState.js.map