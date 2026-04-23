import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import fjwt from '@fastify/jwt';
import { config } from '../config/index.js';
import type { Role } from './jwt.js';
import type { Permission } from './jwt.js';
import { PERMISSIONS } from './jwt.js';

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

export async function registerAuth(app: FastifyInstance): Promise<void> {
  await app.register(fjwt, {
    secret: config.jwt.secret,
    sign: { expiresIn: config.jwt.expiresIn },
  });

  app.decorate('requireAuth', async function (request: FastifyRequest, reply: FastifyReply) {
    try {
      await request.jwtVerify();
    } catch {
      return reply.status(401).send({ error: 'Unauthorized', message: 'Invalid or missing token' });
    }
  });

  app.decorate('requireRole', (...allowedRoles: Role[]) => {
    return async (request: FastifyRequest, reply: FastifyReply) => {
      const payload = (request as { user?: JwtPayload }).user;
      if (!payload || !allowedRoles.includes(payload.role)) {
        return reply.status(403).send({ error: 'Forbidden', message: 'Insufficient permissions' });
      }
    };
  });

  app.decorate('requirePermission', (...required: Permission[]) => {
    return async (request: FastifyRequest, reply: FastifyReply) => {
      const payload = (request as { user?: JwtPayload }).user;
      if (!payload) {
        return reply.status(401).send({ error: 'Unauthorized' });
      }
      if (payload.role === 'admin') return;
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
        (request as { user?: JwtPayload }).user = decoded as JwtPayload;
      } catch {
        // ignore invalid token here; routes can call requireAuth
      }
    }
  });
}
