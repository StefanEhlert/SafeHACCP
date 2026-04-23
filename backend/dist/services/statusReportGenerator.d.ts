/** Eintrag pro Gerät für die Status-Tabelle. */
export interface StatusRow {
    gerat: string;
    battery: string;
    soll: string;
    mp1: string;
    mp2: string;
    mp3: string;
    mp4: string;
    mp5: string;
    mp6: string;
    mp7: string;
    mp8: string;
    comment: string;
    reinigung: string;
}
/** Generiert die Status-Report-Tabelle im MySQL-Konsolen-Stil für den angegebenen Tag. */
export declare function generateStatusReport(dateStr: string): Promise<string>;
//# sourceMappingURL=statusReportGenerator.d.ts.map