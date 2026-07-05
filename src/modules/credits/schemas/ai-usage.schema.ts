import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument } from "mongoose";

export type AiUsageStatus = "success" | "failed" | "refunded";

/**
 * Record of each AI call that consumed credits. One row per request. Drives
 * usage analytics and the `/credits/usage` history endpoint.
 */
@Schema({
  timestamps: { createdAt: "created_at", updatedAt: false },
})
export class AiUsage {
  @Prop({ type: String, required: true, index: true })
  user_id!: string;

  @Prop({ type: String, required: true })
  provider!: string; // "zai" | "openrouter"

  @Prop({ type: String, required: true })
  model!: string; // e.g. "glm-5.2"

  @Prop({ type: Number, default: 0, min: 0 })
  prompt_tokens!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  completion_tokens!: number;

  @Prop({ type: Number, required: true })
  credits_used!: number;

  @Prop({
    type: String,
    required: true,
    enum: ["success", "failed", "refunded"] as const,
    default: "success",
  })
  status!: AiUsageStatus;

  /** Optional link to the ledger entry that debited the credits. */
  @Prop({ type: String })
  ledger_reference?: string;

  @Prop({ type: String })
  error_message?: string;

  created_at?: Date;
}

export type AiUsageDocument = HydratedDocument<AiUsage>;
export const aiUsageSchema = SchemaFactory.createForClass(AiUsage);

aiUsageSchema.index({ user_id: 1, created_at: -1 });
