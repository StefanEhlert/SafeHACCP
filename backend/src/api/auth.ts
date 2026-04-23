import type { FastifyInstance } from 'fastify';
import { findByUsername, verifyPassword, createUser, hasAnyUsers, getEffectivePermissions } from '../services/users.js';
import { runIncrementalSync } from '../services/channelDailyAggregator.js';

export async function registerAuthRoutes(app: FastifyInstance, apiPrefix: string) {
  const base = `${apiPrefix}/auth`;

  // Login
  app.post<{ Body: { username: string; password: string } }>(
    `${base}/login`,
    {
      schema: {
        body: {
          type: 'object',
          required: ['username', 'password'],
          properties: {
            username: { type: 'string' },
            password: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const { username, password } = request.body;
      const user = await findByUsername(username);
      if (!user || !(await verifyPassword(user, password))) {
        return reply.status(401).send({ error: 'Invalid credentials' });
      }
      const permissions = getEffectivePermissions(user);
      const token = app.jwt.sign({
        sub: user.id,
        username: user.username,
        role: user.role,
        permissions,
      });
      runIncrementalSync().catch((err) => app.log?.warn?.(err, 'Background aggregation after login failed'));
      return reply.send({ token, user: { id: user.id, username: user.username, role: user.role, permissions } });
    }
  );

  // Current user (requires token)
  app.get(`${base}/me`, { preHandler: [app.requireAuth] }, async (request, reply) => {
    const payload = (request as { user?: { sub: string; username: string; role: string; permissions: string[] } }).user!;
    return reply.send({ user: { id: payload.sub, username: payload.username, role: payload.role, permissions: payload.permissions ?? [] } });
  });

  // Setup: create first admin (only when no users exist)
  app.post<{ Body: { username: string; password: string } }>(
    `${base}/setup`,
    {
      schema: {
        body: {
          type: 'object',
          required: ['username', 'password'],
          properties: {
            username: { type: 'string' },
            password: { type: 'string', minLength: 6 },
          },
        },
      },
    },
    async (request, reply) => {
      const hasUsers = await hasAnyUsers();
      if (hasUsers) {
        return reply.status(403).send({ error: 'Setup already completed', message: 'Users exist' });
      }
      const { username, password } = request.body;
      const user = await createUser(username, password, 'admin');
      const permissions = getEffectivePermissions({ id: user.id, username: user.username, role: user.role, permissions: user.permissions, passwordHash: '', createdAt: user.createdAt });
      const token = app.jwt.sign({
        sub: user.id,
        username: user.username,
        role: user.role,
        permissions,
      });
      return reply.send({ token, user: { ...user, permissions } });
    }
  );
}
