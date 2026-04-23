import { getCouchDb } from './couch.js';
const DOC_ID = 'alarm-device-config';
function defaultAlarmTypeConfig() {
    return { routeIds: [] };
}
function defaultDeviceAlarmConfig() {
    return {
        useTemplate: true,
        warning: defaultAlarmTypeConfig(),
        alarm: defaultAlarmTypeConfig(),
        battery: defaultAlarmTypeConfig(),
        sensorFailure: defaultAlarmTypeConfig(),
        additionalAlarms: [],
    };
}
function defaultAllDevicesConfig() {
    return {
        warning: defaultAlarmTypeConfig(),
        alarm: defaultAlarmTypeConfig(),
        battery: defaultAlarmTypeConfig(),
        sensorFailure: defaultAlarmTypeConfig(),
        status: defaultAlarmTypeConfig(),
    };
}
async function getDoc() {
    const db = getCouchDb();
    try {
        return (await db.get(DOC_ID));
    }
    catch (err) {
        const e = err;
        if (e?.statusCode === 404) {
            return {
                _id: DOC_ID,
                allDevices: defaultAllDevicesConfig(),
                devices: {},
            };
        }
        throw err;
    }
}
export async function getAlarmDeviceConfig() {
    const doc = await getDoc();
    return {
        allDevices: { ...defaultAllDevicesConfig(), ...doc.allDevices },
        devices: doc.devices ?? {},
        alarmTexts: doc.alarmTexts ?? {},
    };
}
export async function saveAlarmDeviceConfig(cfg) {
    const db = getCouchDb();
    const existing = await getDoc();
    const toSave = {
        _id: DOC_ID,
        _rev: existing._rev,
        allDevices: { ...defaultAllDevicesConfig(), ...cfg.allDevices },
        devices: cfg.devices ?? {},
        alarmTexts: cfg.alarmTexts ?? {},
    };
    await db.insert(toSave);
    return { allDevices: toSave.allDevices, devices: toSave.devices, alarmTexts: toSave.alarmTexts };
}
export async function saveAlarmTexts(texts) {
    const doc = await getDoc();
    const db = getCouchDb();
    const toSave = {
        _id: DOC_ID,
        _rev: doc._rev,
        allDevices: doc.allDevices ?? defaultAllDevicesConfig(),
        devices: doc.devices ?? {},
        alarmTexts: texts,
    };
    await db.insert(toSave);
    return texts;
}
/** Liefert die Konfiguration für ein Gerät (mit Defaults). */
export function getDeviceConfig(cfg, deviceId) {
    const d = cfg.devices[deviceId];
    if (!d)
        return defaultDeviceAlarmConfig();
    return {
        ...defaultDeviceAlarmConfig(),
        ...d,
        warning: { ...defaultAlarmTypeConfig(), ...d.warning },
        alarm: { ...defaultAlarmTypeConfig(), ...d.alarm },
        battery: { ...defaultAlarmTypeConfig(), ...d.battery },
        sensorFailure: { ...defaultAlarmTypeConfig(), ...d.sensorFailure },
        additionalAlarms: d.additionalAlarms ?? [],
    };
}
//# sourceMappingURL=alarmDeviceConfig.js.map