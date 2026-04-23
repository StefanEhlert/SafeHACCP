import { getCouchDb } from './couch.js';

export type AlarmType = 'warning' | 'alarm' | 'battery' | 'sensorFailure' | 'status';

export interface AlarmTypeConfig {
  routeIds: string[];
}

export interface DeviceAlarmConfig {
  /** Bei true: Werte von „Alle Geräte“ verwenden. Bei false: individuelle Werte (nicht überschreiben). */
  useTemplate: boolean;
  warning: AlarmTypeConfig;
  alarm: AlarmTypeConfig;
  battery: AlarmTypeConfig;
  sensorFailure: AlarmTypeConfig;
  additionalAlarms: { id: string; name?: string; routeIds: string[] }[];
}

export interface AllDevicesAlarmConfig {
  warning: AlarmTypeConfig;
  alarm: AlarmTypeConfig;
  battery: AlarmTypeConfig;
  sensorFailure: AlarmTypeConfig;
  /** Tägliche Zusammenfassung – gilt immer für alle Geräte. */
  status: AlarmTypeConfig;
}

export interface AlarmTexts {
  warning?: string;
  alarm?: string;
  battery?: string;
  sensorFailure?: string;
}

export interface AlarmDeviceConfigDoc {
  allDevices: AllDevicesAlarmConfig;
  devices: Record<string, DeviceAlarmConfig>;
  alarmTexts?: AlarmTexts;
}

const DOC_ID = 'alarm-device-config';

function defaultAlarmTypeConfig(): AlarmTypeConfig {
  return { routeIds: [] };
}

function defaultDeviceAlarmConfig(): DeviceAlarmConfig {
  return {
    useTemplate: true,
    warning: defaultAlarmTypeConfig(),
    alarm: defaultAlarmTypeConfig(),
    battery: defaultAlarmTypeConfig(),
    sensorFailure: defaultAlarmTypeConfig(),
    additionalAlarms: [],
  };
}

function defaultAllDevicesConfig(): AllDevicesAlarmConfig {
  return {
    warning: defaultAlarmTypeConfig(),
    alarm: defaultAlarmTypeConfig(),
    battery: defaultAlarmTypeConfig(),
    sensorFailure: defaultAlarmTypeConfig(),
    status: defaultAlarmTypeConfig(),
  };
}

async function getDoc(): Promise<{ _id: string; _rev?: string } & AlarmDeviceConfigDoc> {
  const db = getCouchDb();
  try {
    return (await db.get(DOC_ID)) as unknown as { _id: string; _rev?: string } & AlarmDeviceConfigDoc;
  } catch (err: unknown) {
    const e = err as { statusCode?: number };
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

export async function getAlarmDeviceConfig(): Promise<AlarmDeviceConfigDoc> {
  const doc = await getDoc();
  return {
    allDevices: { ...defaultAllDevicesConfig(), ...doc.allDevices },
    devices: doc.devices ?? {},
    alarmTexts: doc.alarmTexts ?? {},
  };
}

export async function saveAlarmDeviceConfig(cfg: AlarmDeviceConfigDoc): Promise<AlarmDeviceConfigDoc> {
  const db = getCouchDb();
  const existing = await getDoc();
  const toSave = {
    _id: DOC_ID,
    _rev: existing._rev,
    allDevices: { ...defaultAllDevicesConfig(), ...cfg.allDevices },
    devices: cfg.devices ?? {},
    alarmTexts: cfg.alarmTexts ?? {},
  };
  await db.insert(toSave as unknown as Record<string, unknown>);
  return { allDevices: toSave.allDevices, devices: toSave.devices, alarmTexts: toSave.alarmTexts };
}

export async function saveAlarmTexts(texts: AlarmTexts): Promise<AlarmTexts> {
  const doc = await getDoc();
  const db = getCouchDb();
  const toSave = {
    _id: DOC_ID,
    _rev: doc._rev,
    allDevices: doc.allDevices ?? defaultAllDevicesConfig(),
    devices: doc.devices ?? {},
    alarmTexts: texts,
  };
  await db.insert(toSave as unknown as Record<string, unknown>);
  return texts;
}

/** Liefert die Konfiguration für ein Gerät (mit Defaults). */
export function getDeviceConfig(cfg: AlarmDeviceConfigDoc, deviceId: string): DeviceAlarmConfig {
  const d = cfg.devices[deviceId];
  if (!d) return defaultDeviceAlarmConfig();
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
