import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument } from "mongoose";

/**
 * Persisted refresh token. The token itself is stored hashed (SHA-256); the
 * plaintext is only ever returned to the client once at issue time. Supports
 * single-use rotation (`revoked_at` set on use) and revocation on logout.
 */
@Schema({
  timestamps: { createdAt: "issued_at", updatedAt: false },
})
export class RefreshToken {
  @Prop({ type: String, required: true, unique: true, index: true })
  token_hash!: string; // sha-256 of the plaintext refresh token

  @Prop({ type: String, required: true, index: true })
  user_id!: string;

  @Prop({ type: Date, required: true })
  expires_at!: Date;

  @Prop({ type: Date, default: null })
  revoked_at?: Date | null;

  @Prop({ type: String })
  user_agent?: string;

  @Prop({ type: String })
  ip_address?: string;

  issued_at?: Date;
}

export type RefreshTokenDocument = HydratedDocument<RefreshToken>;

export const refreshTokenSchema = SchemaFactory.createForClass(RefreshToken);

// TTL index: MongoDB auto-deletes documents at expires_at + 24h grace.
refreshTokenSchema.index(
  { expires_at: 1 },
  { expireAfterSeconds: 60 * 60 * 24 }
);
