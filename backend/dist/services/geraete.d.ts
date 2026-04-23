export interface Kuehlgeraet {
    id: string;
    bezeichnung: string;
    standort: string;
    channelId: string | null;
    aktDurchschnitt: number | null;
    sollTemp: number;
    warnTemp: number;
    alarmTemp: number;
    tempOffset: number;
}
export declare function listGeraete(): Promise<Kuehlgeraet[]>;
export declare function createGeraet(data: Omit<Kuehlgeraet, 'id'>): Promise<Kuehlgeraet>;
export declare function updateGeraet(id: string, data: Omit<Kuehlgeraet, 'id'>): Promise<Kuehlgeraet | null>;
export declare function deleteGeraet(id: string): Promise<boolean>;
//# sourceMappingURL=geraete.d.ts.map