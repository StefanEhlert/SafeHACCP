export interface PrintListOptions {
    geraetIds: string[];
    vonMonat: number;
    bisMonat: number;
    jahr: number;
    /** Angemeldeter Benutzer für Fußzeile (optional) */
    userName?: string;
}
export declare function createTemperatureListPdf(options: PrintListOptions): Promise<Buffer>;
//# sourceMappingURL=temperatureListPdf.d.ts.map