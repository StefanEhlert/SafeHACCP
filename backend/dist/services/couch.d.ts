import { type DocumentScope } from 'nano';
export declare function resetCouchDb(): void;
export declare class CouchNotConfiguredError extends Error {
    constructor();
}
export declare function getCouchDb(): DocumentScope<Record<string, unknown>>;
export declare function ensureCouchDbExists(): Promise<void>;
export declare function isCouchReachable(): Promise<boolean>;
//# sourceMappingURL=couch.d.ts.map