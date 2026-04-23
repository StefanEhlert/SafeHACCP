export interface AlarmMessageEntry {
    routeId: string;
    sentAt: string;
    title: string;
    message: string;
}
export declare function addAlarmMessage(entry: AlarmMessageEntry): Promise<void>;
export declare function getAlarmMessages(routeId: string): Promise<AlarmMessageEntry[]>;
//# sourceMappingURL=alarmMessageLog.d.ts.map