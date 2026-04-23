import Fastify from 'fastify';
import cors from '@fastify/cors';
import { CouchNotConfiguredError } from './services/couch.js';
import fastifyStatic from '@fastify/static';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from './config/index.js';
import { registerAuth } from './auth/index.js';
import { registerHealthRoutes } from './api/health.js';
import { registerBootstrapRoutes } from './api/bootstrap.js';
import { registerAuthRoutes } from './api/auth.js';
import { registerUsersRoutes } from './api/users.js';
import { registerConfigRoutes } from './api/config.js';
import { registerTemperatureRoutes } from './api/temperatures.js';
import { registerCompanyRoutes } from './api/company.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export async function buildApp() {
    const app = Fastify({ logger: config.nodeEnv !== 'test' });
    await app.register(cors, {
        origin: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
    });
    await registerAuth(app);
    await registerHealthRoutes(app, config.apiPrefix);
    await registerBootstrapRoutes(app, config.apiPrefix);
    await registerAuthRoutes(app, config.apiPrefix);
    await registerUsersRoutes(app, config.apiPrefix);
    await registerConfigRoutes(app, config.apiPrefix);
    await registerTemperatureRoutes(app, config.apiPrefix);
    await registerCompanyRoutes(app, config.apiPrefix);
    app.setErrorHandler((err, _request, reply) => {
        if (err instanceof CouchNotConfiguredError) {
            return reply.status(503).send({
                error: 'CouchDB nicht konfiguriert',
                message: err.message,
                code: 'COUCH_NOT_CONFIGURED',
            });
        }
        if (err.validation) {
            return reply.status(400).send({
                error: 'Validation error',
                message: err.message,
            });
        }
        app.log?.error?.(err);
        return reply.status(err.statusCode ?? 500).send({
            error: 'Internal Server Error',
            message: err.message ?? 'Unknown error',
        });
    });
    // Admin-UI (gebautes Konfig-Frontend)
    const adminPath = path.resolve(__dirname, '..', 'public', 'admin');
    try {
        await app.register(fastifyStatic, {
            root: adminPath,
            prefix: '/admin',
        });
        // /admin ohne Trailing-Slash -> index.html
        app.get('/admin', async (_request, reply) => {
            return reply.sendFile('index.html', adminPath);
        });
    }
    catch (err) {
        app.log?.warn?.({ err, adminPath }, 'Admin-UI static files not available');
    }
    // SPA-Fallback: /admin/* ohne statische Datei -> index.html
    app.setNotFoundHandler(async (request, reply) => {
        const urlPath = request.url.split('?')[0];
        if (urlPath.startsWith('/admin') && !/\.\w+$/.test(urlPath)) {
            return reply.sendFile('index.html', adminPath);
        }
        return reply.status(404).send({ error: 'Not Found' });
    });
    return app;
}
//# sourceMappingURL=app.js.map