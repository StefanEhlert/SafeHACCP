export declare const BATTERY_SUFFIX = "_batterie";
export declare function getTablesForConnection(connectionId: string): Promise<string[]>;
export declare function getColumnsForTable(connectionId: string, tableName: string): Promise<string[]>;
interface DataChannel {
    id: string;
    name?: string;
    connectionId: string;
    tableName?: string;
    timestampColumn?: string;
    valueColumn?: string;
    /** Offset für Temperaturkanäle (wird zu value addiert bei Auslieferung) */
    offset?: number;
}
export type ChannelType = 'temperature' | 'other';
export interface MergedChannel {
    id: string;
    name: string;
    type: ChannelType;
    offset: number;
    batteryValue: number | null;
    aktDurchschnitt: number | null;
}
export declare function getChannels(): Promise<DataChannel[]>;
/** Aktualisiert den Offset eines Kanals in der Config. */
export declare function updateChannelOffset(channelId: string, offset: number): Promise<boolean>;
/**
 * Liefert die Kanalliste für die Temperaturen-API.
 * Kanäle mit _batterie werden mit dem Hauptkanal zusammengeführt.
 * Typisierung: Zahlenwerte → Temperaturkanal.
 * Durchschnitt nur für Temperaturkanäle, Batteriestatus wenn Sekundärkanal existiert.
 */
export declare function getChannelsList(): Promise<MergedChannel[]>;
/**
 * Für Batterie-Anzeige: Kleinster Wert (ungleich 0/null) aus den letzten 10 Datensätzen
 * des angegebenen Kanals. Erwartet die ID des _batterie-Kanals.
 */
export declare function getBatteryValueFromChannel(channelId: string): Promise<number | null>;
/**
 * Liefert den letzten Batteriewert inkl. Zeitstempel (für Alarm-Trigger).
 * Erwartet die ID des _batterie-Kanals. Wert 0 wird nicht zurückgegeben.
 */
export declare function getLastBatteryReadingWithTimestamp(batteryChannelId: string): Promise<{
    value: number;
    timestamp: string;
} | null>;
/**
 * Liefert den Batteriestatus für einen Kanal. Bei Hauptkanal-ID wird der
 * zugehörige _batterie-Kanal ermittelt und dessen Wert zurückgegeben.
 */
export declare function getBatteryValueForChannel(channelId: string): Promise<number | null>;
/** Liefert den letzten Wert; für Temperaturkanäle wird der Offset addiert. */
export declare function getLastChannelValue(channelId: string): Promise<number | null>;
export declare function getLastChannelTimestamp(channelId: string): Promise<string | null>;
/** Liefert den Durchschnitt der letzten 5 Tage; nur für Temperaturkanäle, mit Offset. */
export declare function getAvgLast5Days(channelId: string): Promise<number | null>;
export declare function getRecentChannelData(channelId: string, limit?: number): Promise<{
    timestamp: string;
    value: number;
}[]>;
/** Liefert alle Datumsstrings (YYYY-MM-DD), für die Quelldaten existieren. */
export declare function getAvailableDatesInSource(channelId: string): Promise<string[]>;
/** Liefert Temperaturdaten eines Kanals für einen Zeitraum (inkl. from/to). */
export declare function getChannelDataInRange(channelId: string, fromDate: Date, toDate: Date): Promise<{
    timestamp: string;
    value: number;
}[]>;
export {};
//# sourceMappingURL=connectionMeta.d.ts.map