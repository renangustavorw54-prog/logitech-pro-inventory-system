import { useAuth } from "@/_core/hooks/useAuth";

export type Permission =
  | "CREATE"
  | "READ"
  | "UPDATE"
  | "DELETE"
  | "EXPORT"
  | "MANAGE_USERS";

const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  ADMIN: ["CREATE", "READ", "UPDATE", "DELETE", "EXPORT", "MANAGE_USERS"],
  ESTOQUE: ["CREATE", "READ", "UPDATE", "EXPORT"],
  VISUALIZACAO: ["READ", "EXPORT"],
};

/**
 * Espelha o RBAC do servidor para esconder botões que o usuário não pode usar.
 * A regra de verdade continua sendo aplicada no backend.
 */
export function usePermissions() {
  const { user } = useAuth();
  const role = user?.role ?? "VISUALIZACAO";
  const permissions = ROLE_PERMISSIONS[role] ?? ["READ"];

  const can = (permission: Permission) => permissions.includes(permission);

  return {
    role,
    permissions,
    can,
    canCreate: can("CREATE"),
    canUpdate: can("UPDATE"),
    canDelete: can("DELETE"),
    canExport: can("EXPORT"),
    canManageUsers: can("MANAGE_USERS"),
    isAdmin: role === "ADMIN",
    readOnly: !can("CREATE") && !can("UPDATE") && !can("DELETE"),
  };
}
