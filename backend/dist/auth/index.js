import fjwt from '@fastify/jwt';
import { config } from '../config/index.js';
import { PERMISSIONS } from './jwt.js';
export { ROLES, PERMISSIONS } from './jwt.js';
export async function registerAuth(app) {
    await app.register(fjwt, {
        secret: config.jwt.secret,
        sign: { expiresIn: config.jwt.expiresIn },
    });
    app.decorate('requireAuth', async function (request, reply) {
        try {
            await request.jwtVerify();
        }
        catch {
            return reply.status(401).send({ error: 'Unauthorized', message: 'Invalid or missing token' });
        }
    });
    app.decorate('requireRole', (...allowedRoles) => {
        return async (request, reply) => {
            const payload = request.user;
            if (!payload || !allowedRoles.includes(payload.role)) {
                return reply.status(403).send({ error: 'Forbidden', message: 'Insufficient permissions' });
            }
        };
    });
    app.decorate('requirePermission', (...required) => {
        return async (request, reply) => {
            const payload = request.user;
            if (!payload) {
                return reply.status(401).send({ error: 'Unauthorized' });
            }
            if (payload.role === 'admin')
                return;
            const perms = payload.permissions ?? PERMISSIONS;
            const hasAny = required.some((p) => perms.includes(p));
            if (!hasAny) {
                return reply.status(403).send({ error: 'Forbidden', message: 'Module access denied' });
            }
        };
    });
    app.addHook('preHandler', async (request, reply) => {
        const auth = request.headers.authorization;
        if (auth?.startsWith('Bearer ')) {
            try {
                const decoded = await request.jwtVerify();
                request.user = decoded;
            }
            catch {
                // ignore invalid token here; routes can call requireAuth
            }
        }
    });
}
//# sourceMappingURL=index.js.map