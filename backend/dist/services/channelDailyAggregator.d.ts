export type ReinigungArt = 'MHD-Kontrolle' | 'Gereinigt' | 'Desinfiziert' | 'Generalreinigung';
export interface DayRecord {
    lastTimestamp: string | null;
    battery: number | null;
    mp1: number | null;
    mp2: number | null;
    mp3: number | null;
    mp4: number | null;
    mp5: number | null;
    mp6: number | null;
    mp7: number | null;
    mp8: number | null;
    comment: string;
    reinigung: ReinigungArt | null;
}
/** Ein Dokument pro Kanal – alle Tagesdaten gebündelt. */
export interface ChannelBundledDoc {
    _id: string;
    _rev?: string;
    channelId: string;
    channelName: string;
    days: Record<string, DayRecord>;
    lastSync: string;
}
/** Flaches Record für API-Kompatibilität (date + DayRecord). */
export interface ChannelDailyDoc {
    channelId: string;
    date: string;
    lastTimestamp: string | null;
    battery: number | null;
    mp1: number | null;
    mp2: number | null;
    mp3: number | null;
    mp4: number | null;
    mp5: number | null;
    mp6: number | null;
    mp7: number | null;
    mp8: number | null;
    comment: string;
    reinigung: ReinigungArt | null;
}
export declare function aggregateChannelDay(channelId: string, date: Date): Promise<DayRecord | null>;
export declare function getChannelDaily(channelId: string, dateStr: string): Promise<ChannelDailyDoc | null>;
export declare function getChannelDailyRange(channelId: string, from: string, to: string): Promise<ChannelDailyDoc[]>;
/** Rohdaten kommen weiterhin aus der Quelldatenbank (MariaDB) – keine Speicherung in CouchDB. */
export declare function getRawDataForDay(channelId: string, dateStr: string): Promise<{
    timestamp: string;
    value: number;
}[]>;
export declare function updateChannelDaily(channelId: string, dateStr: string, data: {
    comment?: string;
    reinigung?: ReinigungArt | null;
}): Promise<ChannelDailyDoc | null>;
export declare function getTemperatureChannelIds(): Promise<string[]>;
/** Vergleicht Quelldaten mit CouchDB und liefert fehlende Datumsstrings. */
export declare function getMissingDatesForChannel(channelId: string): Promise<string[]>;
/** Liefert alle Datumsstrings, die aggregiert werden müssen: fehlende Tage + Tage mit weniger als 8 Messpunkten. */
export declare function getDatesToAggregate(channelId: string): Promise<string[]>;
/** Startet bei Backend-Start: Vollabgleich pro Kanal, aggregiert fehlende Tage und Tage mit < 8 Messpunkten. */
export declare function runFullSync(): Promise<{
    channelId: string;
    channelName: string;
    aggregated: number;
    totalInSource: number;
}[]>;
export declare function runIncrementalSync(): Promise<{
    channelId: string;
    aggregated: number;
}[]>;
//# sourceMappingURL=channelDailyAggregator.d.ts.map