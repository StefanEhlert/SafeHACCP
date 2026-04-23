import type { FastifyInstance } from 'fastify';
import { type ConnectionType, type ConnectionParams } from '../services/connectionTest.js';
export type DbConnectionType = ConnectionType;
export interface DbConnection {
    id: string;
    name: string;
    type: DbConnectionType;
    status?: 'ok' | 'error' | 'unknown';
    statusMessage?: string;
    params: ConnectionParams;
}
export type DataChannelAcquisition = 'table_per_channel' | 'single_row_per_channel' | 'document_per_channel';
export interface DataChannel {
    id: string;
    name: string;
    connectionId: string;
    acquisitionType: DataChannelAcquisition;
    status?: 'ok' | 'error' | 'unknown';
    statusMessage?: string;
    tableName?: string;
    timestampColumn?: string;
    valueColumn?: string;
    /** Offset für Temperaturkanäle (wird zu value addiert bei Auslieferung) */
    offset?: number;
}
export type AlarmRouteType = 'email' | 'telegram' | 'mqtt' | 'safehaccpmobile' | 'callmebot';
export interface AlarmRoute {
    id: string;
    name: string;
    type: AlarmRouteType;
    /** ISO-Datum der letzten erfolgreichen Verbindungstests (email/telegram/mqtt/callmebot) */
    lastTestedAt?: string;
    params: {
        /** E-Mail: Empfängeradressen, SMTP */
        to?: string;
        smtpHost?: string;
        smtpPort?: number;
        smtpEncryption?: 'none' | 'starttls' | 'tls';
        smtpUser?: string;
        smtpPass?: string;
        /** Telegram: Bot-Token, Chat-IDs ( mehrere Empfänger ) */
        botToken?: string;
        chatId?: string; /** @deprecated – für Rückwärtskompatibilität, nutze chatIds */
        chatIds?: string[];
        /** MQTT: Topic */
        topic?: string;
        /** safeHACCPmobile: Benutzer-IDs */
        userIds?: string[];
        /** CallMeBot: whatsapp | telegram, apikey, phone (WhatsApp), user (Telegram @username) */
        callmebotSubType?: 'whatsapp' | 'telegram';
        callmebotApikey?: string;
        callmebotPhone?: string;
        callmebotUser?: string;
    };
}
/** Gespeicherte SMTP-Verbindungen (wiederverwendbar, Fallback-Reihenfolge) */
export interface SmtpConfig {
    smtpHost: string;
    smtpPort?: number;
    smtpEncryption?: 'none' | 'starttls' | 'tls';
    smtpUser?: string;
    smtpPass?: string;
}
/** Gibt die Alarmrouten als Liste (id, name) zurück – für Auswahl im Frontend. */
export declare function getAlarmRoutesForSelection(): Promise<{
    id: string;
    name: string;
}[]>;
export declare function registerConfigRoutes(app: FastifyInstance, apiPrefix: string): Promise<void>;
//# sourceMappingURL=config.d.ts.map