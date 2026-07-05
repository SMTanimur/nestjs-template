import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument } from "mongoose";

/**
 * Append-only ledger. Every credit movement (grant, topup, debit, refund,
 * adjustment) is recorded here for auditability. Entries are never edited or
 * deleted — only inserted.
 */
export type LedgerEntryType =
  | "grant"
  | "topup"
  | "debit"
  | "refund"
  | "adjustment";

@Schema({
  timestamps: { createdAt: "created_at", updatedAt: false },
})
export class CreditLedger {
  @Prop({ type: String, required: true, index: true })
  user_id!: string;

  @Prop({
    type: String,
    required: true,
    enum: ["grant", "topup", "debit", "refund", "adjustment"] as const,
  })
  entry_type!: LedgerEntryType;

  /** Signed integer: positive for credits added, negative for debits. */
  @Prop({ type: Number, required: true })
  amount!: number;

  /** Snapshot of the wallet balance after this entry was applied. */
  @Prop({ type: Number, required: true })
  balance_after!: number;

  @Prop({ type: String, required: true })
  reason!: string;

  /** Optional correlation id (e.g. an ai-usage id, an admin action id). */
  @Prop({ type: String })
  reference?: string;

  @Prop({ type: String })
  actor_id?: string; // who performed the action (admin id, or "system")

  created_at?: Date;
}

export type CreditLedgerDocument = HydratedDocument<CreditLedger>;
export const creditLedgerSchema = SchemaFactory.createForClass(CreditLedger);

// Compound index for the paginated user-history query.
creditLedgerSchema.index({ user_id: 1, created_at: -1 });
