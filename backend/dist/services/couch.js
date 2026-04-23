import nano from 'nano';
import { getEffectiveCouchConfig, getCouchConnectionUrl, isCouchConfigured } from '../config/couch-config.js';
let db = null;
export function resetCouchDb() {
    db = null;
}
export class CouchNotConfiguredError extends Error {
    constructor() {
        super('CouchDB ist nicht konfiguriert. Bitte in der Konfig-UI unter /admin einrichten.');
    }
}
export function getCouchDb() {
    if (!isCouchConfigured()) {
        throw new CouchNotConfiguredError();
    }
    if (!db) {
        const { db: dbName } = getEffectiveCouchConfig();
        const client = nano(getCouchConnectionUrl());
        db = client.db.use(dbName);
    }
    return db;
}
export async function ensureCouchDbExists() {
    const { db: dbName } = getEffectiveCouchConfig();
    const client = nano(getCouchConnectionUrl());
    try {
        await client.db.get(dbName);
    }
    catch (err) {
        const e = err;
        if (e?.statusCode === 404) {
            await client.db.create(dbName);
        }
        else {
            throw err;
        }
    }
}
export async function isCouchReachable() {
    if (!isCouchConfigured())
        return false;
    try {
        const { db: dbName } = getEffectiveCouchConfig();
        const client = nano(getCouchConnectionUrl());
        await client.db.get(dbName);
        return true;
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=couch.js.map