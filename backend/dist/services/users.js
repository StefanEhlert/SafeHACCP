import bcrypt from 'bcryptjs';
import { getCouchDb } from './couch.js';
import { PERMISSIONS } from '../auth/jwt.js';
const USERS_DOC_ID = 'users';
const SALT_ROUNDS = 10;
/** Admin hat immer alle Berechtigungen; fehlendes Feld = Rückwärtskompatibilität (alle) */
export function getEffectivePermissions(user) {
    if (user.role === 'admin')
        return [...PERMISSIONS];
    return user.permissions ?? [...PERMISSIONS];
}
async function getUsersDoc() {
    const db = getCouchDb();
    try {
        const doc = (await db.get(USERS_DOC_ID));
        return doc;
    }
    catch (err) {
        const e = err;
        if (e?.statusCode === 404) {
            return { _id: USERS_DOC_ID, list: [] };
        }
        throw err;
    }
}
async function saveUsersDoc(doc) {
    const db = getCouchDb();
    await db.insert(doc);
}
export async function findByUsername(username) {
    const doc = await getUsersDoc();
    return doc.list.find((u) => u.username.toLowerCase() === username.toLowerCase()) ?? null;
}
export async function verifyPassword(user, password) {
    return bcrypt.compare(password, user.passwordHash);
}
export async function hashPassword(password) {
    return bcrypt.hash(password, SALT_ROUNDS);
}
export async function listUsers() {
    const doc = await getUsersDoc();
    return doc.list.map(({ passwordHash: _, ...u }) => u);
}
export async function createUser(username, password, role, permissions, email, phone) {
    const doc = await getUsersDoc();
    if (doc.list.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
        throw new Error('Username already exists');
    }
    const id = `user-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const user = {
        id,
        username,
        passwordHash: await hashPassword(password),
        role,
        permissions: role === 'admin' ? undefined : permissions,
        email: email?.trim() || undefined,
        phone: phone?.trim() || undefined,
        createdAt: new Date().toISOString(),
    };
    doc.list.push(user);
    await saveUsersDoc(doc);
    const { passwordHash: _, ...out } = user;
    return out;
}
export async function updateUser(id, updates) {
    const doc = await getUsersDoc();
    const idx = doc.list.findIndex((u) => u.id === id);
    if (idx === -1)
        return null;
    if (updates.username)
        doc.list[idx].username = updates.username;
    if (updates.email !== undefined)
        doc.list[idx].email = updates.email?.trim() || undefined;
    if (updates.phone !== undefined)
        doc.list[idx].phone = updates.phone?.trim() || undefined;
    if (updates.role !== undefined) {
        doc.list[idx].role = updates.role;
        if (updates.role === 'admin')
            doc.list[idx].permissions = undefined;
    }
    if (updates.permissions !== undefined && doc.list[idx].role !== 'admin') {
        doc.list[idx].permissions = updates.permissions;
    }
    if (updates.password)
        doc.list[idx].passwordHash = await hashPassword(updates.password);
    await saveUsersDoc(doc);
    const { passwordHash: _, ...out } = doc.list[idx];
    return out;
}
export async function deleteUser(id) {
    const doc = await getUsersDoc();
    const idx = doc.list.findIndex((u) => u.id === id);
    if (idx === -1)
        return false;
    doc.list.splice(idx, 1);
    await saveUsersDoc(doc);
    return true;
}
export function hasAnyUsers() {
    return getUsersDoc().then((d) => d.list.length > 0);
}
//# sourceMappingURL=users.js.map