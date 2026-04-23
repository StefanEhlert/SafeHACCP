import bcrypt from 'bcryptjs';
import { getCouchDb } from './couch.js';
import type { Role } from '../auth/jwt.js';
import { PERMISSIONS, type Permission } from '../auth/jwt.js';

const USERS_DOC_ID = 'users';
const SALT_ROUNDS = 10;

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  role: Role;
  permissions?: Permission[];
  email?: string;
  phone?: string;
  createdAt: string;
}

/** Admin hat immer alle Berechtigungen; fehlendes Feld = Rückwärtskompatibilität (alle) */
export function getEffectivePermissions(user: User): Permission[] {
  if (user.role === 'admin') return [...PERMISSIONS];
  return user.permissions ?? [...PERMISSIONS];
}

interface UsersDoc {
  _id: string;
  _rev?: string;
  list: User[];
}

async function getUsersDoc(): Promise<UsersDoc> {
  const db = getCouchDb();
  try {
    const doc = (await db.get(USERS_DOC_ID)) as unknown as UsersDoc;
    return doc;
  } catch (err: unknown) {
    const e = err as { statusCode?: number };
    if (e?.statusCode === 404) {
      return { _id: USERS_DOC_ID, list: [] };
    }
    throw err;
  }
}

async function saveUsersDoc(doc: UsersDoc): Promise<void> {
  const db = getCouchDb();
  await db.insert(doc as unknown as Record<string, unknown>);
}

export async function findByUsername(username: string): Promise<User | null> {
  const doc = await getUsersDoc();
  return doc.list.find((u) => u.username.toLowerCase() === username.toLowerCase()) ?? null;
}

export async function verifyPassword(user: User, password: string): Promise<boolean> {
  return bcrypt.compare(password, user.passwordHash);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function listUsers(): Promise<Omit<User, 'passwordHash'>[]> {
  const doc = await getUsersDoc();
  return doc.list.map(({ passwordHash: _, ...u }) => u);
}

export async function createUser(
  username: string,
  password: string,
  role: Role,
  permissions?: Permission[],
  email?: string,
  phone?: string
): Promise<Omit<User, 'passwordHash'>> {
  const doc = await getUsersDoc();
  if (doc.list.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    throw new Error('Username already exists');
  }
  const id = `user-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const user: User = {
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

export async function updateUser(
  id: string,
  updates: { username?: string; password?: string; role?: Role; permissions?: Permission[]; email?: string; phone?: string }
): Promise<Omit<User, 'passwordHash'> | null> {
  const doc = await getUsersDoc();
  const idx = doc.list.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  if (updates.username) doc.list[idx].username = updates.username;
  if (updates.email !== undefined) doc.list[idx].email = updates.email?.trim() || undefined;
  if (updates.phone !== undefined) doc.list[idx].phone = updates.phone?.trim() || undefined;
  if (updates.role !== undefined) {
    doc.list[idx].role = updates.role;
    if (updates.role === 'admin') doc.list[idx].permissions = undefined;
  }
  if (updates.permissions !== undefined && doc.list[idx].role !== 'admin') {
    doc.list[idx].permissions = updates.permissions;
  }
  if (updates.password) doc.list[idx].passwordHash = await hashPassword(updates.password);
  await saveUsersDoc(doc);
  const { passwordHash: _, ...out } = doc.list[idx];
  return out;
}

export async function deleteUser(id: string): Promise<boolean> {
  const doc = await getUsersDoc();
  const idx = doc.list.findIndex((u) => u.id === id);
  if (idx === -1) return false;
  doc.list.splice(idx, 1);
  await saveUsersDoc(doc);
  return true;
}

export function hasAnyUsers(): Promise<boolean> {
  return getUsersDoc().then((d) => d.list.length > 0);
}
