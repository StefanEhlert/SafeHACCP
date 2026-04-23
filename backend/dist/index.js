import { buildApp } from './app.js';
import { config } from './config/index.js';
import { isCouchConfigured } from './config/couch-config.js';
import { ensureCouchDbExists } from './services/couch.js';
import { startAggregationScheduler } from './services/aggregationScheduler.js';
async function main() {
    if (isCouchConfigured()) {
        try {
            await ensureCouchDbExists();
        }
        catch (err) {
            console.warn('CouchDB init skipped (not reachable):', err instanceof Error ? err.message : err);
        }
    }
    else {
        console.info('CouchDB: Keine Konfiguration – bitte in der Konfig-UI unter /admin einrichten.');
    }
    const app = await buildApp();
    try {
        await app.listen({ port: config.port, host: '0.0.0.0' });
        app.log?.info?.({ port: config.port }, `SafeHACCP API listening at http://0.0.0.0:${config.port}${config.apiPrefix}`);
        startAggregationScheduler();
    }
    catch (err) {
        app.log?.error?.(err);
        process.exit(1);
    }
}
main();
//# sourceMappingURL=index.js.map