import {
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  forwardRef,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { createHash, randomUUID } from "crypto";
import { ConfigService } from "@nestjs/config";
import { UsersService } from "../users/users.service";
import { CreateUserDto } from "../users/dto/create-user.dto";
import { UserDocument } from "../users/schemas/user.schema";
import {
  RefreshToken,
  RefreshTokenDocument,
} from "./schemas/refresh-token.schema";
import type { JwtPayload } from "./strategies/jwt.strategy";
import type { EnvConfig } from "../../config/env-validation";

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  expires_in: number; // seconds
  token_type: "Bearer";
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(forwardRef(() => UsersService)) private users: UsersService,
    private jwt: JwtService,
    private config: ConfigService<EnvConfig>,
    @InjectModel(RefreshToken.name)
    private refreshTokenModel: Model<RefreshTokenDocument>
  ) {}

  async register(dto: CreateUserDto): Promise<{ user: UserDocument; tokens: TokenPair }> {
    const user = await this.users.create(dto);
    const tokens = await this.issueTokens(user);
    return { user, tokens };
  }

  async login(email: string, password: string): Promise<{ user: UserDocument; tokens: TokenPair }> {
    const user = await this.users.findByEmailWithPassword(email);
    if (!user) {
      throw new UnauthorizedException("Invalid credentials");
    }
    const ok = await user.comparePassword?.(password);
    if (!ok) {
      throw new UnauthorizedException("Invalid credentials");
    }
    if (!user.is_active) {
      throw new UnauthorizedException("Account disabled");
    }
    await this.users.touchLastLogin(user.id);
    const tokens = await this.issueTokens(user);
    return { user, tokens };
  }

  /**
   * Single-use refresh token rotation: the presented token is revoked, and a
   * brand-new pair is issued. Reusing a revoked token is rejected.
   */
  async refresh(refreshToken: string): Promise<TokenPair> {
    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.refreshTokenModel.findOne({ token_hash: tokenHash });
    if (!stored) {
      throw new UnauthorizedException("Invalid refresh token");
    }
    if (stored.revoked_at) {
      // Possible token reuse — revoke the whole family defensively.
      await this.refreshTokenModel.updateMany(
        { user_id: stored.user_id, revoked_at: null },
        { revoked_at: new Date() }
      );
      throw new UnauthorizedException("Refresh token reused — all sessions revoked");
    }
    if (stored.expires_at < new Date()) {
      throw new UnauthorizedException("Refresh token expired");
    }

    // Rotate: revoke the old, issue a new pair.
    stored.revoked_at = new Date();
    await stored.save();

    const user = await this.users.findById(stored.user_id);
    if (!user) throw new NotFoundException("User not found");
    return this.issueTokens(user);
  }

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = this.hashToken(refreshToken);
    await this.refreshTokenModel.updateOne(
      { token_hash: tokenHash },
      { revoked_at: new Date() }
    );
  }

  private async issueTokens(user: UserDocument): Promise<TokenPair> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role ?? "user",
    };
    const accessTtl = this.config.get<string>("JWT_ACCESS_TTL") ?? "15m";
    const refreshTtl = this.config.get<string>("JWT_REFRESH_TTL") ?? "7d";

    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.get<string>("JWT_ACCESS_SECRET"),
      expiresIn: accessTtl,
    });

    // Refresh token: opaque UUID, stored hashed, signed with the refresh secret
    // so the client can't tamper and we can validate expiry on the wire too.
    const refreshUuid = randomUUID();
    const refreshToken = await this.jwt.signAsync(
      { jti: refreshUuid, sub: user.id },
      {
        secret: this.config.get<string>("JWT_REFRESH_SECRET"),
        expiresIn: refreshTtl,
      }
    );

    const expiresInMs = this.ttlToMs(refreshTtl);
    await this.refreshTokenModel.create({
      token_hash: this.hashToken(refreshToken),
      user_id: user.id,
      expires_at: new Date(Date.now() + expiresInMs),
    });

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: this.ttlToMs(accessTtl) / 1000,
      token_type: "Bearer",
    };
  }

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private ttlToMs(ttl: string): number {
    const match = /^(\d+)([smhd])$/.exec(ttl.trim());
    if (!match) return 15 * 60 * 1000;
    const value = parseInt(match[1], 10);
    const unit = match[2];
    const multipliers: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
    return value * (multipliers[unit] ?? 60_000);
  }
}
