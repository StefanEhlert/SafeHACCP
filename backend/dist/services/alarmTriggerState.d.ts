export interface DeviceTriggerState {
    /** Letzter verarbeiteter Temperatur-Messzeitpunkt (Trigger erst wieder bei neuem Messpunkt) */
    lastProcessedTimestamp?: string;
    /** Letzter Batterie-Trigger-Zeitpunkt (um Doppelauslösung zu vermeiden) */
    lastBatteryTriggeredAt?: string;
    /** Letzter Sensor-Ausfall-Trigger (um Doppelauslösung zu vermeiden) */
    lastSensorFailureTriggeredAt?: string;
}
export declare function getDeviceTriggerState(deviceId: string): Promise<DeviceTriggerState>;
export declare function updateDeviceTriggerState(deviceId: string, patch: Partial<DeviceTriggerState>): Promise<void>;
//# sourceMappingURL=alarmTriggerState.d.ts.map