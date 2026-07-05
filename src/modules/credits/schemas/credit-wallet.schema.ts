import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument } from "mongoose";

/**
 * Per-user credit wallet. One document per user (unique `user_id`). The
 * `credit_balance` is an integer count of credits; debits are atomic and
 * guarded by optimistic concurrency (the `__v` version key + a retry loop in
 * the service).
 */
@Schema({
  timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
  optimisticConcurrency: true,
  versionKey: "__v",
})
export class CreditWallet {
  @Prop({ type: String, required: true, unique: true, index: true })
  user_id!: string;

  @Prop({ type: Number, required: true, default: 0, min: 0 })
  credit_balance!: number;

  @Prop({ type: Number, default: 0 })
  total_granted!: number;

  @Prop({ type: Number, default: 0 })
  total_spent!: number;

  created_at?: Date;
  updated_at?: Date;
}

export type CreditWalletDocument = HydratedDocument<CreditWallet>;
export const creditWalletSchema = SchemaFactory.createForClass(CreditWallet);
