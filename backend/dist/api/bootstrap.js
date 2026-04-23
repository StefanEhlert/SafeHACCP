import { getCouchConfig, saveCouchConfig, isCouchConfigured, normalizeCouchUrl } from '../config/couch-config.js';
import { isCouchReachable, resetCouchDb, ensureCouchDbExists } from '../services/couch.js';
import { hasAnyUsers } from '../services/users.js';
export async function registerBootstrapRoutes(app, apiPrefix) {
    const base = `${apiPrefix}/bootstrap`;
    app.get(`${base}/status`, async (_request, reply) => {
        const couchConfigured = isCouchConfigured();
        let couchReachable = false;
        let hasUsers = false;
        if (couchConfigured) {
            try {
                couchReachable = await isCouchReachable();
                if (couchReachable) {
                    hasUsers = await hasAnyUsers();
                }
            }
            catch {
                // ignore
            }
        }
        return reply.send({
            couchConfigured,
            couchReachable,
            hasUsers,
            needsCouchConfig: !couchConfigured,
            needsSetup: couchConfigured && couchReachable && !hasUsers,
        });
    });
    app.put(`${base}/couch`, {
        schema: {
            body: {
                type: 'object',
                required: ['url', 'db'],
                properties: {
                    url: { type: 'string' },
                    db: { type: 'string' },
                    username: { type: 'string' },
                    password: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { url, db, username, password } = request.body;
        const normalizedUrl = normalizeCouchUrl(url);
        saveCouchConfig({ url: normalizedUrl, db, username: username || undefined, password: password || undefined });
        resetCouchDb();
        try {
            await ensureCouchDbExists();
            const reachable = await isCouchReachable();
            return reply.send({ success: true, reachable });
        }
        catch (err) {
            return reply.status(503).send({
                success: false,
                reachable: false,
                message: err instanceof Error ? err.message : 'CouchDB-Verbindung fehlgeschlagen',
            });
        }
    });
    app.get(`${base}/couch`, async (_request, reply) => {
        const cfg = getCouchConfig();
        if (!cfg) {
            return reply.send({ configured: false, url: null, db: null, username: null });
        }
        return reply.send({
            configured: true,
            url: cfg.url,
            db: cfg.db,
            username: cfg.username ?? null,
        });
    });
}
//# sourceMappingURL=bootstrap.js.map