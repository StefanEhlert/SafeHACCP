import type { Role } from '../auth/jwt.js';
import { type Permission } from '../auth/jwt.js';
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
export declare function getEffectivePermissions(user: User): Permission[];
export declare function findByUsername(username: string): Promise<User | null>;
export declare function verifyPassword(user: User, password: string): Promise<boolean>;
export declare function hashPassword(password: string): Promise<string>;
export declare function listUsers(): Promise<Omit<User, 'passwordHash'>[]>;
export declare function createUser(username: string, password: string, role: Role, permissions?: Permission[], email?: string, phone?: string): Promise<Omit<User, 'passwordHash'>>;
export declare function updateUser(id: string, updates: {
    username?: string;
    password?: string;
    role?: Role;
    permissions?: Permission[];
    email?: string;
    phone?: string;
}): Promise<Omit<User, 'passwordHash'> | null>;
export declare function deleteUser(id: string): Promise<boolean>;
export declare function hasAnyUsers(): Promise<boolean>;
//# sourceMappingURL=users.d.ts.map