import { type MqttClient } from 'mqtt';
export declare function getMqttClient(): MqttClient | null;
export declare function connectMqtt(): Promise<MqttClient | null>;
export declare function publishAlarm(payload: {
    type: string;
    message: string;
    [key: string]: unknown;
}): void;
export declare function disconnectMqtt(): Promise<void>;
export interface TestMqttOptions {
    url: string;
    topicPrefix?: string;
    username?: string;
    password?: string;
}
export declare function testMqttConnection(opts: TestMqttOptions): Promise<{
    success: boolean;
    error?: string;
}>;
//# sourceMappingURL=mqtt.d.ts.map