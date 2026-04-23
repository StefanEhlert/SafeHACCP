import { config as loadEnv } from 'dotenv';
loadEnv();
export const config = {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: parseInt(process.env.PORT ?? '3000', 10),
    apiPrefix: process.env.API_PREFIX ?? '/api',
    /** MariaDB (Temperaturdaten) – optional, wird ggf. aus CouchDB-Config ergänzt */
    maria: {
        host: process.env.MARIA_HOST ?? 'localhost',
        port: parseInt(process.env.MARIA_PORT ?? '3306', 10),
        user: process.env.MARIA_USER ?? '',
        password: process.env.MARIA_PASSWORD ?? '',
        database: process.env.MARIA_DATABASE ?? '',
    },
    /** CouchDB (App-Daten, Nutzer, Konfiguration) */
    couch: {
        url: process.env.COUCH_URL ?? 'http://localhost:5984',
        db: process.env.COUCH_DB ?? 'safehaccp',
    },
    /** Persistenter Speicher für hochgeladene/generierte Dokumente */
    storagePath: process.env.STORAGE_PATH ?? './data/documents',
    /** JWT */
    jwt: {
        secret: process.env.JWT_SECRET ?? 'change-me-in-production',
        expiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
    },
    /** MQTT (optional) – Alarme an OpenHAB/Broker */
    mqtt: {
        enabled: process.env.MQTT_ENABLED === 'true',
        url: process.env.MQTT_URL ?? 'mqtt://localhost:1883',
        topicPrefix: process.env.MQTT_TOPIC_PREFIX ?? 'safehaccp/alarms',
        username: process.env.MQTT_USERNAME ?? undefined,
        password: process.env.MQTT_PASSWORD ?? undefined,
    },
};
//# sourceMappingURL=index.js.map