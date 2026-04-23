export interface CouchConfig {
    url: string;
    db: string;
    username?: string;
    password?: string;
}
export declare function getCouchConfig(): CouchConfig | null;
export declare function saveCouchConfig(config: CouchConfig): void;
export declare function isCouchConfigured(): boolean;
export declare function getEffectiveCouchConfig(): {
    url: string;
    db: string;
    username?: string;
    password?: string;
};
/** Normalisiert die CouchDB-URL (z. B. fehlendes http:// ergänzen) */
export declare function normalizeCouchUrl(url: string): string;
/** Erzeugt die Verbindungs-URL inkl. Credentials (falls gesetzt) */
export declare function getCouchConnectionUrl(): string;
//# sourceMappingURL=couch-config.d.ts.map