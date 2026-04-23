export type ConnectionType = 'mariadb' | 'mysql' | 'postgresql' | 'couchdb' | 'mongodb' | 'json' | 'xml' | 'excel';
export interface ConnectionParams {
    host?: string;
    port?: number;
    user?: string;
    password?: string;
    database?: string;
    url?: string;
    db?: string;
    username?: string;
    path?: string;
    ssl?: boolean;
}
export interface TestResult {
    success: boolean;
    message?: string;
}
export declare function testConnection(type: ConnectionType, params: ConnectionParams): Promise<TestResult>;
//# sourceMappingURL=connectionTest.d.ts.map