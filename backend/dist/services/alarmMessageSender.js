import { getCouchDb } from './couch.js';
import { getAlarmDeviceConfig, getDeviceConfig } from './alarmDeviceConfig.js';
import { sendAlarmEmail } from './emailService.js';
import { sendTelegramMessage } from './telegramService.js';
import { sendCallMeBotMessage } from './callMeBotService.js';
import { publishAlarm } from './mqtt.js';
import { addAlarmMessage } from './alarmMessageLog.js';
const DEFAULT_TEMPLATES = {
    warning: 'Achtung! %Gerät% hat seine Soll-Temperatur von %Soll-Wert% um %Value% überschritten! Bitte prüfen, ob Maßnahmen erforderlich sind!',
    alarm: 'Achtung! %Gerät% hat seine Soll-Temperatur von %Soll-Wert% um %Value% überschritten! Es sind sofortige Maßnahmen erforderlich!',
    battery: 'Achtung! Die Ladung der Batterie im Gerät: %Gerät% ist auf %Value% gesunken! Bitte neue Batterien einsetzen oder die Akkus laden!',
    sensorFailure: 'Achtung! %Gerät% liefert seit 24h keine Sensordaten mehr! Entweder die Stromversorgung ist zusammengebrochen oder es liegt ein Defekt in der Informationskette vor - bitte umgehend prüfen und Maßnahmen ergreifen!',
};
function formatTimestamp(iso) {
    try {
        const d = new Date(iso);
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        const h = String(d.getHours()).padStart(2, '0');
        const m = String(d.getMinutes()).padStart(2, '0');
        const s = String(d.getSeconds()).padStart(2, '0');
        return `${day}.${month}.${year} - ${h}:${m}:${s}`;
    }
    catch {
        return iso;
    }
}
function appendUnitIfMissing(value, unit, template) {
    const upper = value.toUpperCase();
    if (unit === '°C' && (upper.includes('°C') || upper.includes('CELSIUS')))
        return value;
    if (unit === '%' && value.includes('%'))
        return value;
    return value + unit;
}
export function expandAlarmTemplate(template, params, type) {
    let gerat = params.gerat;
    let sollWert = params.sollWert;
    let value = type === 'sensorFailure' && params.lastTimestamp
        ? formatTimestamp(params.lastTimestamp)
        : params.value;
    if (type === 'warning' || type === 'alarm') {
        sollWert = appendUnitIfMissing(sollWert, '°C', template);
        value = appendUnitIfMissing(value, '°C', template);
    }
    else if (type === 'battery') {
        value = appendUnitIfMissing(value, '%', template);
    }
    return template
        .replace(/%Gerät%/g, gerat)
        .replace(/%Soll-Wert%/g, sollWert)
        .replace(/%Value%/g, value);
}
async function getConfig() {
    const db = getCouchDb();
    try {
        const doc = (await db.get('config'));
        return {
            alarmRoutes: doc.alarmRoutes ?? [],
            smtpHosts: doc.smtpHosts ?? [],
        };
    }
    catch {
        return { alarmRoutes: [], smtpHosts: [] };
    }
}
export async function sendAlarmToRoutes(routeIds, alarmType, message, title) {
    if (routeIds.length === 0)
        return;
    const { alarmRoutes, smtpHosts } = await getConfig();
    const sentAt = new Date().toISOString();
    for (const routeId of routeIds) {
        const route = alarmRoutes.find((r) => r.id === routeId);
        if (!route)
            continue;
        try {
            if (route.type === 'email') {
                const to = route.params?.to ?? '';
                const routeParams = route.params;
                const paramsList = routeParams.smtpHost?.trim()
                    ? [routeParams, ...smtpHosts]
                    : smtpHosts;
                const res = await sendAlarmEmail(paramsList, to, title, message);
                if (res.success) {
                    await addAlarmMessage({ routeId, sentAt, title, message });
                }
            }
            else if (route.type === 'telegram') {
                const token = route.params?.botToken ?? '';
                const chatIds = [
                    ...(route.params?.chatIds ?? []),
                    ...(route.params?.chatId ? [route.params.chatId] : []),
                ].filter(Boolean);
                for (const chatId of chatIds) {
                    const res = await sendTelegramMessage(token, chatId, message);
                    if (res.success) {
                        await addAlarmMessage({ routeId, sentAt, title, message });
                    }
                }
            }
            else if (route.type === 'callmebot') {
                const subType = route.params?.callmebotSubType ?? 'whatsapp';
                const params = {
                    subType,
                    apikey: route.params?.callmebotApikey,
                    phone: route.params?.callmebotPhone,
                    user: route.params?.callmebotUser,
                };
                const res = await sendCallMeBotMessage(params, message);
                if (res.success) {
                    await addAlarmMessage({ routeId, sentAt, title, message });
                }
            }
            else if (route.type === 'mqtt') {
                publishAlarm({
                    type: alarmType,
                    message,
                    title,
                    timestamp: sentAt,
                });
                await addAlarmMessage({ routeId, sentAt, title, message });
            }
            // safehaccpmobile: optional, hier nicht implementiert
        }
        catch (err) {
            console.error(`[alarm] Fehler beim Senden an Route ${route.name}:`, err);
        }
    }
}
export async function triggerAlarm(deviceId, geratBezeichnung, alarmType, params) {
    const cfg = await getAlarmDeviceConfig();
    const devCfg = getDeviceConfig(cfg, deviceId);
    const allCfg = cfg.allDevices;
    const routeIds = alarmType === 'warning'
        ? (devCfg.useTemplate ? allCfg.warning : devCfg.warning).routeIds
        : alarmType === 'alarm'
            ? (devCfg.useTemplate ? allCfg.alarm : devCfg.alarm).routeIds
            : alarmType === 'battery'
                ? (devCfg.useTemplate ? allCfg.battery : devCfg.battery).routeIds
                : (devCfg.useTemplate ? allCfg.sensorFailure : devCfg.sensorFailure).routeIds;
    if (routeIds.length === 0)
        return;
    const template = (cfg.alarmTexts?.[alarmType] && cfg.alarmTexts[alarmType].trim()) ||
        DEFAULT_TEMPLATES[alarmType];
    const message = expandAlarmTemplate(template, params, alarmType);
    const title = `SafeHACCP – ${alarmType === 'warning' ? 'Warn-Temperatur' : alarmType === 'alarm' ? 'Alarm-Temperatur' : alarmType === 'battery' ? 'Batterie' : 'Sensor-Ausfall'}`;
    await sendAlarmToRoutes(routeIds, alarmType, message, title);
}
/** Sendet die tägliche Status-Meldung an die konfigurierten Routen (allDevices.status). */
export async function sendDailyStatusReport(dateStr) {
    const { getAlarmDeviceConfig } = await import('./alarmDeviceConfig.js');
    const { generateStatusReport } = await import('./statusReportGenerator.js');
    const cfg = await getAlarmDeviceConfig();
    const routeIds = cfg.allDevices.status.routeIds;
    if (routeIds.length === 0)
        return;
    const message = await generateStatusReport(dateStr);
    const title = `SafeHACCP – Tages-Status ${dateStr}`;
    await sendAlarmToRoutes(routeIds, 'status', message, title);
}
//# sourceMappingURL=alarmMessageSender.js.map