import mysql from 'mysql2/promise';
import { config } from '../config/index.js';
let pool = null;
export function getMariaPool() {
    if (!config.maria.database || !config.maria.user) {
        return null;
    }
    if (!pool) {
        pool = mysql.createPool({
            host: config.maria.host,
            port: config.maria.port,
            user: config.maria.user,
            password: config.maria.password,
            database: config.maria.database,
            waitForConnections: true,
            connectionLimit: 10,
            queueLimit: 0,
        });
    }
    return pool;
}
export async function closeMariaPool() {
    if (pool) {
        await pool.end();
        pool = null;
    }
}
//# sourceMappingURL=maria.js.map