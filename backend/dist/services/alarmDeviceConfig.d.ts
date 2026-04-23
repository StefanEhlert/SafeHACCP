export type AlarmType = 'warning' | 'alarm' | 'battery' | 'sensorFailure' | 'status';
export interface AlarmTypeConfig {
    routeIds: string[];
}
export interface DeviceAlarmConfig {
    /** Bei true: Werte von „Alle Geräte“ verwenden. Bei false: individuelle Werte (nicht überschreiben). */
    useTemplate: boolean;
    warning: AlarmTypeConfig;
    alarm: AlarmTypeConfig;
    battery: AlarmTypeConfig;
    sensorFailure: AlarmTypeConfig;
    additionalAlarms: {
        id: string;
        name?: string;
        routeIds: string[];
    }[];
}
export interface AllDevicesAlarmConfig {
    warning: AlarmTypeConfig;
    alarm: AlarmTypeConfig;
    battery: AlarmTypeConfig;
    sensorFailure: AlarmTypeConfig;
    /** Tägliche Zusammenfassung – gilt immer für alle Geräte. */
    status: AlarmTypeConfig;
}
export interface AlarmTexts {
    warning?: string;
    alarm?: string;
    battery?: string;
    sensorFailure?: string;
}
export interface AlarmDeviceConfigDoc {
    allDevices: AllDevicesAlarmConfig;
    devices: Record<string, DeviceAlarmConfig>;
    alarmTexts?: AlarmTexts;
}
export declare function getAlarmDeviceConfig(): Promise<AlarmDeviceConfigDoc>;
export declare function saveAlarmDeviceConfig(cfg: AlarmDeviceConfigDoc): Promise<AlarmDeviceConfigDoc>;
export declare function saveAlarmTexts(texts: AlarmTexts): Promise<AlarmTexts>;
/** Liefert die Konfiguration für ein Gerät (mit Defaults). */
export declare function getDeviceConfig(cfg: AlarmDeviceConfigDoc, deviceId: string): DeviceAlarmConfig;
//# sourceMappingURL=alarmDeviceConfig.d.ts.map