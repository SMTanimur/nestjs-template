import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { CreditWallet, creditWalletSchema } from "./schemas/credit-wallet.schema";
import { CreditLedger, creditLedgerSchema } from "./schemas/credit-ledger.schema";
import { AiUsage, aiUsageSchema } from "./schemas/ai-usage.schema";
import { CreditsService } from "./credits.service";
import { CreditsController } from "./credits.controller";

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CreditWallet.name, schema: creditWalletSchema },
      { name: CreditLedger.name, schema: creditLedgerSchema },
      { name: AiUsage.name, schema: aiUsageSchema },
    ]),
  ],
  controllers: [CreditsController],
  providers: [CreditsService],
  exports: [CreditsService],
})
export class CreditsModule {}
