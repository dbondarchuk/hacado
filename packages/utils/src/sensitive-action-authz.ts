import type { SessionUser } from "@hacado/types/users";

/** Owner/admin may perform critical money/domain/integration changes. */
export function canManageCriticalIntegrations(
  user: SessionUser | null | undefined,
): boolean {
  if (!user) return false;

  return user.role === "owner" || user.role === "admin";
}
