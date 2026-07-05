import {
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { ClientSession, Model } from "mongoose";
import { v4 as uuidv4 } from "uuid";
import {
  CreditWallet,
  CreditWalletDocument,
} from "./schemas/credit-wallet.schema";
import {
  CreditLedger,
  CreditLedgerDocument,
  LedgerEntryType,
} from "./schemas/credit-ledger.schema";
import { AiUsage, AiUsageDocument } from "./schemas/ai-usage.schema";
import {
  InsufficientCreditsException,
  WalletConflictException,
} from "./credits.exceptions";
import { TopupDto } from "./dto/topup.dto";
import { DebitDto } from "./dto/debit.dto";
import { RecordAiUsageDto } from "./dto/ai-usage.dto";

const MAX_DEBIT_RETRIES = 4;

@Injectable()
export class CreditsService {
  constructor(
    @InjectModel(CreditWallet.name)
    private walletModel: Model<CreditWalletDocument>,
    @InjectModel(CreditLedger.name)
    private ledgerModel: Model<CreditLedgerDocument>,
    @InjectModel(AiUsage.name)
    private usageModel: Model<AiUsageDocument>
  ) {}

  /**
   * Get (or lazily create) a user's wallet. Wallets start at zero balance.
   */
  async getWallet(userId: string): Promise<CreditWalletDocument> {
    let wallet = await this.walletModel.findOne({ user_id: userId });
    if (!wallet) {
      wallet = await this.walletModel.create({
        user_id: userId,
        credit_balance: 0,
        total_granted: 0,
        total_spent: 0,
      });
    }
    return wallet;
  }

  /**
   * Add credits to a wallet (user-initiated top-up, simulating a purchase).
   * Appends a `topup` ledger entry atomically.
   */
  async topUp(
    userId: string,
    dto: TopupDto,
    actorId: string = "self"
  ): Promise<CreditWalletDocument> {
    return this.applyEntry({
      userId,
      entryType: "topup",
      amount: dto.amount,
      reason: dto.reason ?? "User top-up",
      actorId,
      reference: `topup-${uuidv4()}`,
    });
  }

  /**
   * Grant credits (admin only). Appends a `grant` ledger entry.
   */
  async grant(
    userId: string,
    amount: number,
    reason: string,
    adminId: string
  ): Promise<CreditWalletDocument> {
    return this.applyEntry({
      userId,
      entryType: "grant",
      amount,
      reason,
      actorId: adminId,
      reference: `grant-${uuidv4()}`,
    });
  }

  /**
   * Atomically debit credits. Retries on optimistic-concurrency conflict so
   * concurrent debits don't corrupt the balance. Throws
   * InsufficientCreditsException (HTTP 402) when the balance is too low.
   */
  async debit(
    userId: string,
    dto: DebitDto
  ): Promise<{ wallet: CreditWalletDocument; reference: string }> {
    const reference = dto.reference ?? `debit-${uuidv4()}`;
    let lastError: unknown;

    for (let attempt = 0; attempt < MAX_DEBIT_RETRIES; attempt++) {
      try {
        return await this.debitTxn(userId, dto.amount, dto.reason, reference);
      } catch (err) {
        lastError = err;
        // Insufficient balance is deterministic — no retry will fix it.
        if (err instanceof InsufficientCreditsException) throw err;
        // Any other failure (likely a transient write conflict) — retry.
      }
    }

    if (lastError instanceof Error) throw lastError;
    throw new WalletConflictException();
  }

  /**
   * Single debit attempt inside a transaction. `Connection.transaction(cb)`
   * passes its own session to the callback, which we forward to each op so
   * they all commit or roll back together.
   */
  private async debitTxn(
    userId: string,
    amount: number,
    reason: string,
    reference: string
  ): Promise<{ wallet: CreditWalletDocument; reference: string }> {
    return this.walletModel.db.transaction(async (session) => {
      const wallet = await this.walletModel
        .findOneAndUpdate(
          { user_id: userId },
          { $setOnInsert: { user_id: userId, credit_balance: 0, total_granted: 0, total_spent: 0 } },
          { upsert: true, new: true, session }
        );

      if (wallet.credit_balance < amount) {
        throw new InsufficientCreditsException(wallet.credit_balance, amount);
      }

      const balanceAfter = wallet.credit_balance - amount;
      await this.walletModel.updateOne(
        { _id: wallet._id },
        { $inc: { credit_balance: -amount, total_spent: amount } },
        { session }
      );

      await this.ledgerModel.create(
        [
          {
            user_id: userId,
            entry_type: "debit" as LedgerEntryType,
            amount: -amount,
            balance_after: balanceAfter,
            reason,
            reference,
            actor_id: "self",
          },
        ],
        { session }
      );

      wallet.credit_balance = balanceAfter;
      wallet.total_spent += amount;
      return { wallet, reference };
    });
  }

  /**
   * Apply a credit-increasing entry (topup/grant/refund/adjustment). Simpler
   * than debit since there's no "insufficient balance" case to guard.
   */
  private async applyEntry(args: {
    userId: string;
    entryType: LedgerEntryType;
    amount: number;
    reason: string;
    actorId: string;
    reference: string;
  }): Promise<CreditWalletDocument> {
    return this.walletModel.db.transaction(async (session) => {
      const wallet = await this.walletModel.findOneAndUpdate(
        { user_id: args.userId },
        {
          $setOnInsert: {
            user_id: args.userId,
            credit_balance: 0,
            total_granted: 0,
            total_spent: 0,
          },
        },
        { upsert: true, new: true, session }
      );

      const balanceAfter = wallet.credit_balance + args.amount;
      await this.walletModel.updateOne(
        { _id: wallet._id },
        { $inc: { credit_balance: args.amount, total_granted: args.amount } },
        { session }
      );

      await this.ledgerModel.create(
        [
          {
            user_id: args.userId,
            entry_type: args.entryType,
            amount: args.amount,
            balance_after: balanceAfter,
            reason: args.reason,
            reference: args.reference,
            actor_id: args.actorId,
          },
        ],
        { session }
      );

      wallet.credit_balance = balanceAfter;
      wallet.total_granted += args.amount;
      return wallet;
    });
  }

  /**
   * Paginated ledger history for a user.
   */
  async getLedger(
    userId: string,
    page = 1,
    limit = 20
  ): Promise<{
    items: CreditLedgerDocument[];
    page: number;
    limit: number;
    total: number;
  }> {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.ledgerModel
        .find({ user_id: userId })
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(limit),
      this.ledgerModel.countDocuments({ user_id: userId }),
    ]);
    return { items, page, limit, total };
  }

  /**
   * Record an AI call. If `credits_used` > 0, debits the wallet first; if the
   * debit fails (insufficient balance), the usage row is still recorded with
   * status "failed" and the error bubbles up.
   */
  async recordUsage(
    userId: string,
    dto: RecordAiUsageDto
  ): Promise<{ usage: AiUsageDocument; reference?: string }> {
    let reference: string | undefined;
    if (dto.credits_used > 0) {
      const debitResult = await this.debit(userId, {
        amount: dto.credits_used,
        reason: `AI call: ${dto.provider}/${dto.model}`,
        reference: dto.status === "success" ? undefined : undefined,
      });
      reference = debitResult.reference;
    }

    const usage = await this.usageModel.create({
      user_id: userId,
      provider: dto.provider,
      model: dto.model,
      prompt_tokens: dto.prompt_tokens,
      completion_tokens: dto.completion_tokens,
      credits_used: dto.credits_used,
      status: dto.status ?? "success",
      ledger_reference: reference,
      error_message: dto.error_message,
    });

    return { usage, reference };
  }

  async getUsage(
    userId: string,
    page = 1,
    limit = 20
  ): Promise<{
    items: AiUsageDocument[];
    page: number;
    limit: number;
    total: number;
  }> {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.usageModel
        .find({ user_id: userId })
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(limit),
      this.usageModel.countDocuments({ user_id: userId }),
    ]);
    return { items, page, limit, total };
  }
}
