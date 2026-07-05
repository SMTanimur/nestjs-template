import { SetMetadata } from "@nestjs/common";

/**
 * Roles required to access a route. Combined with RolesGuard.
 * Example: @Roles('admin')
 */
export const ROLES_KEY = "roles";
export const Roles = (...roles: Array<"user" | "admin">) =>
  SetMetadata(ROLES_KEY, roles);
