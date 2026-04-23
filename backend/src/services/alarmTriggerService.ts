import { listGeraete } from './geraete.js';
import {
  getChannels,
  getLastChannelValue,
  getLastChannelTimestamp,
  getChannelDataInRange,
  getLastBatteryReadingWithTimestamp,
  BATTERY_SUFFIX,
} from './connectionMeta.js';
import { getDeviceTriggerState, updateDeviceTriggerState } from './alarmTriggerState.js';
import { triggerAlarm } from './alarmMessageSender.js';

/** Führt alle Alarm-Trigger-Prüfungen durch. Sollte nach der Aggregation ausgeführt werden. */
export async function runAlarmTriggers(): Promise<void> {
  const geraete = await listGeraete();
  const channels = await getChannels();
  const mainChannels = channels.filter((c) => !(c.name ?? c.id).endsWith(BATTERY_SUFFIX));

  for (const g of geraete) {
    if (!g.channelId) continue;
    const channel = mainChannels.find((c) => c.id === g.channelId);
    if (!channel) continue;

    const state = await getDeviceTriggerState(g.id);
    const bezeichnung = g.bezeichnung ?? g.id;

    await checkTemperatureTriggers(g, state, bezeichnung);
    await checkBatteryTrigger(g, channel, state, bezeichnung);
    await checkSensorFailureTrigger(g, state, bezeichnung);
  }
}

async function checkTemperatureTriggers(
  g: { id: string; channelId: string | null; sollTemp: number; warnTemp: number; alarmTemp: number },
  state: { lastProcessedTimestamp?: string },
  bezeichnung: string
): Promise<void> {
  if (!g.channelId) return;

  const [value, timestamp] = await Promise.all([
    getLastChannelValue(g.channelId),
    getLastChannelTimestamp(g.channelId),
  ]);

  if (value == null || !timestamp) return;

  const lastProcessed = state.lastProcessedTimestamp ?? '';
  if (timestamp <= lastProcessed) return;

  const soll = g.sollTemp;
  const diff = value - soll;
  if (diff <= 0) {
    await updateDeviceTriggerState(g.id, { lastProcessedTimestamp: timestamp });
    return;
  }

  const cfg = await import('./alarmDeviceConfig.js').then((m) => m.getAlarmDeviceConfig());
  const devCfg = (await import('./alarmDeviceConfig.js').then((m) => m.getDeviceConfig))(cfg, g.id);
  const warningRoutes = devCfg.useTemplate ? cfg.allDevices.warning.routeIds : devCfg.warning.routeIds;
  const alarmRoutes = devCfg.useTemplate ? cfg.allDevices.alarm.routeIds : devCfg.alarm.routeIds;

  if (warningRoutes.length === 0 && alarmRoutes.length === 0) {
    await updateDeviceTriggerState(g.id, { lastProcessedTimestamp: timestamp });
    return;
  }

  const diffStr = String(Math.round(diff * 10) / 10);
  const sollStr = String(g.sollTemp);
  const valueStr = String(Math.round(value * 10) / 10);

  if (value > g.alarmTemp) {
    await triggerAlarm(g.id, bezeichnung, 'alarm', {
      gerat: bezeichnung,
      geratId: g.id,
      sollWert: sollStr,
      value: diffStr,
    });
  } else if (value > g.warnTemp) {
    await triggerAlarm(g.id, bezeichnung, 'warning', {
      gerat: bezeichnung,
      geratId: g.id,
      sollWert: sollStr,
      value: diffStr,
    });
  }

  await updateDeviceTriggerState(g.id, { lastProcessedTimestamp: timestamp });
}

async function checkBatteryTrigger(
  g: { id: string },
  channel: { id: string; name?: string },
  state: { lastBatteryTriggeredAt?: string },
  bezeichnung: string
): Promise<void> {
  const channels = await getChannels();
  const batteryChannel = channels.find((c) => (c.name ?? c.id) === (channel.name ?? channel.id) + BATTERY_SUFFIX);
  if (!batteryChannel) return;

  const reading = await getLastBatteryReadingWithTimestamp(batteryChannel.id);
  if (!reading) return;
  if (reading.value > 10 || reading.value === 0) return;

  const lastTriggered = state.lastBatteryTriggeredAt ?? '';
  if (reading.timestamp <= lastTriggered) return;

  await triggerAlarm(g.id, bezeichnung, 'battery', {
    gerat: bezeichnung,
    geratId: g.id,
    sollWert: '10',
    value: String(Math.round(reading.value)),
  });

  await updateDeviceTriggerState(g.id, { lastBatteryTriggeredAt: reading.timestamp });
}

async function checkSensorFailureTrigger(
  g: { id: string; channelId: string | null },
  state: { lastSensorFailureTriggeredAt?: string },
  bezeichnung: string
): Promise<void> {
  if (!g.channelId) return;

  const now = new Date();
  const from = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const rows = await getChannelDataInRange(g.channelId, from, now);

  if (rows.length > 0) return;

  const lastTimestamp = await getLastChannelTimestamp(g.channelId);
  if (!lastTimestamp) return;

  const lastTriggered = state.lastSensorFailureTriggeredAt ?? '';
  const triggeredCutoff = new Date(now.getTime() - 25 * 60 * 60 * 1000).toISOString();
  if (lastTriggered > triggeredCutoff) return;

  await triggerAlarm(g.id, bezeichnung, 'sensorFailure', {
    gerat: bezeichnung,
    geratId: g.id,
    sollWert: '',
    value: '',
    lastTimestamp,
  });

  await updateDeviceTriggerState(g.id, {
    lastSensorFailureTriggeredAt: new Date().toISOString(),
  });
}
