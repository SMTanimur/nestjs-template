import { SetMetadata } from "@nestjs/common";

/**
 * Mark a route (or controller) as public — bypasses the global JwtAuthGuard.
 * Use on register/login/refresh endpoints.
 */
export const IS_PUBLIC_KEY = "isPublic";
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
