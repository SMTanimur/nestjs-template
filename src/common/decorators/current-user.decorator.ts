import { createParamDecorator, ExecutionContext } from "@nestjs/common";

/**
 * Authenticated user payload attached by the JWT strategy.
 * Shape matches the access-token claims.
 */
export interface AuthUser {
  sub: string; // user id
  email: string;
  role: "user" | "admin";
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest();
    return request.user as AuthUser;
  }
);
