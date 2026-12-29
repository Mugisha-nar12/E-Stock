import { z } from 'zod';

export const roleSchema = z.enum(['OWNER', 'MANAGER', 'EMPLOYEE'], {
  error: 'validation.role',
});

export type Role = z.infer<typeof roleSchema>;

/** Each stage adds the permissions that its features need. */
export type Permission = 'company.view' | 'company.update' | 'members.manage';

const permissionsByRole: Record<Role, readonly Permission[]> = {
  OWNER: ['company.view', 'company.update', 'members.manage'],
  MANAGER: ['company.view'],
  EMPLOYEE: ['company.view'],
};

/** The API decides with this. The web app uses it only to hide what a user cannot do. */
export function roleHasPermission(role: Role, permission: Permission): boolean {
  return permissionsByRole[role].includes(permission);
}
