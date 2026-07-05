import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { ConfigService } from "@nestjs/config";
import type { EnvConfig } from "../../../config/env-validation";
import type { AuthUser } from "../../../common/decorators/current-user.decorator";

/**
 * Access-token payload. `sub` is the user id.
 */
export interface JwtPayload {
  sub: string;
  email: string;
  role: "user" | "admin";
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {
  constructor(config: ConfigService<EnvConfig>) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>("JWT_ACCESS_SECRET"),
    });
  }

  /**
   * Passport calls this after verifying the signature + expiry. The returned
   * object becomes `request.user` (and is available via @CurrentUser()).
   */
  async validate(payload: JwtPayload): Promise<AuthUser> {
    if (!payload.sub || !payload.email) {
      throw new UnauthorizedException("Invalid token payload");
    }
    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role ?? "user",
    };
  }
}
