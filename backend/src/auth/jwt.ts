export type Role = 'admin' | 'operator' | 'viewer';

export const ROLES: Role[] = ['admin', 'operator', 'viewer'];

/** Programmbereiche, die pro Benutzer freigegeben werden können */
export type Permission = 'temperatures' | 'cleaning' | 'documents';

export const PERMISSIONS: Permission[] = ['temperatures', 'cleaning', 'documents'];
