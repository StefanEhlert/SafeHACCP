import type { FastifyInstance } from 'fastify';
import type { Role } from './jwt.js';
import type { Permission } from './jwt.js';
export type { Role } from './jwt.js';
export { ROLES, PERMISSIONS } from './jwt.js';
export interface JwtPayload {
    sub: string;
    username: string;
    role: Role;
    permissions: Permission[];
    iat?: number;
    exp?: number;
}
declare module 'fastify' {
    interface FastifyInstance {
        requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
        requireRole: (...roles: Role[]) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
        requirePermission: (...perms: Permission[]) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    }
}
export declare function registerAuth(app: FastifyInstance): Promise<void>;
//# sourceMappingURL=index.d.ts.map