export declare const config: {
    readonly nodeEnv: string;
    readonly port: number;
    readonly apiPrefix: string;
    /** MariaDB (Temperaturdaten) – optional, wird ggf. aus CouchDB-Config ergänzt */
    readonly maria: {
        readonly host: string;
        readonly port: number;
        readonly user: string;
        readonly password: string;
        readonly database: string;
    };
    /** CouchDB (App-Daten, Nutzer, Konfiguration) */
    readonly couch: {
        readonly url: string;
        readonly db: string;
    };
    /** Persistenter Speicher für hochgeladene/generierte Dokumente */
    readonly storagePath: string;
    /** JWT */
    readonly jwt: {
        readonly secret: string;
        readonly expiresIn: string;
    };
    /** MQTT (optional) – Alarme an OpenHAB/Broker */
    readonly mqtt: {
        readonly enabled: boolean;
        readonly url: string;
        readonly topicPrefix: string;
        readonly username: string | undefined;
        readonly password: string | undefined;
    };
};
export type Config = typeof config;
//# sourceMappingURL=index.d.ts.map