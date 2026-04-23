import { getCouchDb } from './couch.js';

const DOC_ID = 'alarm-trigger-state';

export interface DeviceTriggerState {
  /** Letzter verarbeiteter Temperatur-Messzeitpunkt (Trigger erst wieder bei neuem Messpunkt) */
  lastProcessedTimestamp?: string;
  /** Letzter Batterie-Trigger-Zeitpunkt (um Doppelauslösung zu vermeiden) */
  lastBatteryTriggeredAt?: string;
  /** Letzter Sensor-Ausfall-Trigger (um Doppelauslösung zu vermeiden) */
  lastSensorFailureTriggeredAt?: string;
}

interface AlarmTriggerStateDoc {
  _id: string;
  _rev?: string;
  devices: Record<string, DeviceTriggerState>;
}

async function getDoc(): Promise<AlarmTriggerStateDoc> {
  const db = getCouchDb();
  try {
    return (await db.get(DOC_ID)) as unknown as AlarmTriggerStateDoc;
  } catch (err: unknown) {
    const e = err as { statusCode?: number };
    if (e?.statusCode === 404) {
      return { _id: DOC_ID, devices: {} };
    }
    throw err;
  }
}

async function saveDoc(doc: AlarmTriggerStateDoc): Promise<void> {
  const db = getCouchDb();
  await db.insert(doc as unknown as Record<string, unknown>);
}

export async function getDeviceTriggerState(deviceId: string): Promise<DeviceTriggerState> {
  const doc = await getDoc();
  return doc.devices?.[deviceId] ?? {};
}

export async function updateDeviceTriggerState(
  deviceId: string,
  patch: Partial<DeviceTriggerState>
): Promise<void> {
  const doc = await getDoc();
  const current = doc.devices?.[deviceId] ?? {};
  doc.devices = {
    ...(doc.devices ?? {}),
    [deviceId]: { ...current, ...patch },
  };
  await saveDoc(doc);
}
