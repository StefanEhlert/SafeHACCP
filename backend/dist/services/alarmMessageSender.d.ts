type AlarmTextType = 'warning' | 'alarm' | 'battery' | 'sensorFailure';
type AlarmRouteType = AlarmTextType | 'status';
interface AlarmParams {
    gerat: string;
    geratId: string;
    sollWert: string;
    value: string;
    /** Nur bei Sensor-Ausfall: Zeitstempel des letzten Wertes */
    lastTimestamp?: string;
}
export declare function expandAlarmTemplate(template: string, params: AlarmParams, type: AlarmTextType): string;
export declare function sendAlarmToRoutes(routeIds: string[], alarmType: AlarmRouteType, message: string, title: string): Promise<void>;
export declare function triggerAlarm(deviceId: string, geratBezeichnung: string, alarmType: AlarmTextType, params: AlarmParams): Promise<void>;
/** Sendet die tägliche Status-Meldung an die konfigurierten Routen (allDevices.status). */
export declare function sendDailyStatusReport(dateStr: string): Promise<void>;
export {};
//# sourceMappingURL=alarmMessageSender.d.ts.map