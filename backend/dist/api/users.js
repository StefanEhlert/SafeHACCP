import { listUsers, createUser, updateUser, deleteUser } from '../services/users.js';
import { ROLES, PERMISSIONS } from '../auth/jwt.js';
export async function registerUsersRoutes(app, apiPrefix) {
    const base = `${apiPrefix}/users`;
    const adminOnly = [app.requireAuth, app.requireRole('admin')];
    app.get(base, { preHandler: adminOnly }, async (_request, reply) => {
        const users = await listUsers();
        return reply.send({ data: users });
    });
    app.post(base, {
        preHandler: adminOnly,
        schema: {
            body: {
                type: 'object',
                required: ['username', 'password'],
                properties: {
                    username: { type: 'string' },
                    password: { type: 'string', minLength: 6 },
                    role: { type: 'string', enum: ROLES },
                    permissions: { type: 'array', items: { type: 'string', enum: PERMISSIONS } },
                    email: { type: 'string' },
                    phone: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { username, password, role = 'viewer', permissions, email, phone } = request.body;
        if (!ROLES.includes(role)) {
            return reply.status(400).send({ error: 'Invalid role' });
        }
        const validPerms = (permissions?.filter((p) => PERMISSIONS.includes(p)) ?? PERMISSIONS);
        try {
            const user = await createUser(username, password, role, validPerms, email, phone);
            return reply.status(201).send({ data: user });
        }
        catch (err) {
            if (err instanceof Error && err.message === 'Username already exists') {
                return reply.status(409).send({ error: err.message });
            }
            throw err;
        }
    });
    app.put(`${base}/:id`, {
        preHandler: adminOnly,
        schema: {
            params: { type: 'object', properties: { id: { type: 'string' } } },
            body: {
                type: 'object',
                properties: {
                    username: { type: 'string' },
                    password: { type: 'string', minLength: 6 },
                    role: { type: 'string', enum: ROLES },
                    permissions: { type: 'array', items: { type: 'string', enum: PERMISSIONS } },
                    email: { type: 'string' },
                    phone: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { id } = request.params;
        const { username, password, role, permissions, email, phone } = request.body;
        const updates = {};
        if (username)
            updates.username = username;
        if (password)
            updates.password = password;
        if (role && ROLES.includes(role))
            updates.role = role;
        if (permissions !== undefined)
            updates.permissions = permissions.filter((p) => PERMISSIONS.includes(p));
        if (email !== undefined)
            updates.email = email;
        if (phone !== undefined)
            updates.phone = phone;
        const user = await updateUser(id, updates);
        if (!user)
            return reply.status(404).send({ error: 'User not found' });
        return reply.send({ data: user });
    });
    app.delete(`${base}/:id`, { preHandler: adminOnly, schema: { params: { type: 'object', properties: { id: { type: 'string' } } } } }, async (request, reply) => {
        const { id } = request.params;
        const ok = await deleteUser(id);
        if (!ok)
            return reply.status(404).send({ error: 'User not found' });
        return reply.status(204).send();
    });
}
//# sourceMappingURL=users.js.map