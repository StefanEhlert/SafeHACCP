import mqtt from 'mqtt';
import { config } from '../config/index.js';
let client = null;
export function getMqttClient() {
    return client;
}
export async function connectMqtt() {
    if (!config.mqtt.enabled)
        return null;
    if (client?.connected)
        return client;
    const opts = {
        reconnectPeriod: 5000,
        connectTimeout: 10000,
    };
    if (config.mqtt.username)
        opts.username = config.mqtt.username;
    if (config.mqtt.password)
        opts.password = config.mqtt.password;
    return new Promise((resolve) => {
        const c = mqtt.connect(config.mqtt.url, opts);
        c.on('connect', () => {
            client = c;
            resolve(c);
        });
        c.on('error', (err) => {
            console.error('MQTT error:', err);
        });
        c.on('close', () => {
            if (client === c)
                client = null;
        });
        setTimeout(() => resolve(client ?? null), 2000);
    });
}
export function publishAlarm(payload) {
    const c = getMqttClient();
    if (!c?.connected)
        return;
    const topic = `${config.mqtt.topicPrefix}/${payload.type}`;
    c.publish(topic, JSON.stringify(payload), { qos: 1 }, (err) => {
        if (err)
            console.error('MQTT publish error:', err);
    });
}
export async function disconnectMqtt() {
    if (client) {
        client.end();
        client = null;
    }
}
function normalizeMqttUrl(input) {
    const u = input.trim();
    if (!u)
        return u;
    if (/^(mqtt|mqtts|ws|wss):\/\//i.test(u))
        return u;
    if (u.match(/^[a-zA-Z0-9.-]+:\d+$/))
        return `mqtt://${u}`;
    return `mqtt://${u}`;
}
export async function testMqttConnection(opts) {
    const raw = opts.url?.trim();
    if (!raw)
        return { success: false, error: 'Broker-URL fehlt.' };
    const url = normalizeMqttUrl(raw);
    let hostname;
    try {
        const parsed = new URL(url);
        hostname = parsed.hostname;
        if (/^\d+$/.test(hostname)) {
            return { success: false, error: 'Broker-URL ungültig. Bitte Format mqtt://hostname:1883 verwenden (z.B. mqtt://localhost:1883).' };
        }
    }
    catch {
        return { success: false, error: 'Broker-URL ungültig. Bitte Format mqtt://hostname:1883 verwenden.' };
    }
    const topicPrefix = opts.topicPrefix?.trim() || 'safehaccp/alarms';
    const topic = `${topicPrefix}/test`;
    const mqttOpts = {
        connectTimeout: 10000,
        reconnectPeriod: 0,
    };
    if (opts.username)
        mqttOpts.username = opts.username;
    if (opts.password)
        mqttOpts.password = opts.password;
    return new Promise((resolve) => {
        const c = mqtt.connect(url, mqttOpts);
        const timeout = setTimeout(() => {
            c.end(true);
            resolve({ success: false, error: 'Verbindung hat zu lange gedauert.' });
        }, 15000);
        c.on('connect', () => {
            const payload = JSON.stringify({
                type: 'test',
                message: 'SafeHACCP: MQTT-Verbindungstest erfolgreich.',
                timestamp: new Date().toISOString(),
            });
            c.publish(topic, payload, { qos: 0 }, (err) => {
                clearTimeout(timeout);
                c.end(true);
                if (err)
                    resolve({ success: false, error: err.message ?? 'Senden fehlgeschlagen.' });
                else
                    resolve({ success: true });
            });
        });
        c.on('error', (err) => {
            clearTimeout(timeout);
            c.end(true);
            resolve({ success: false, error: err.message ?? 'Verbindungsfehler.' });
        });
    });
}
//# sourceMappingURL=mqtt.js.map