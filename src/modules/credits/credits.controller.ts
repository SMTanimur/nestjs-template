import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { CreditsService } from "./credits.service";
import { TopupDto } from "./dto/topup.dto";
import { DebitDto } from "./dto/debit.dto";
import { RecordAiUsageDto } from "./dto/ai-usage.dto";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthUser } from "../../common/decorators/current-user.decorator";

@ApiTags("credits")
@ApiBearerAuth("access-token")
@Controller("credits")
export class CreditsController {
  constructor(private readonly credits: CreditsService) {}

  @Get("wallet")
  @ApiOperation({ summary: "Get the current user's credit balance" })
  async getWallet(@CurrentUser() user: AuthUser) {
    return this.credits.getWallet(user.sub);
  }

  @Post("topup")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Add credits to your own wallet (simulates a purchase)" })
  async topUp(@CurrentUser() user: AuthUser, @Body() dto: TopupDto) {
    return this.credits.topUp(user.sub, dto);
  }

  @Post("debit")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Spend credits (used internally / by AI calls)" })
  async debit(@CurrentUser() user: AuthUser, @Body() dto: DebitDto) {
    return this.credits.debit(user.sub, dto);
  }

  @Get("ledger")
  @ApiOperation({ summary: "Paginated credit transaction history" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  async getLedger(
    @CurrentUser() user: AuthUser,
    @Query("page") page = 1,
    @Query("limit") limit = 20
  ) {
    return this.credits.getLedger(user.sub, Number(page), Number(limit));
  }

  @Post("usage")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Record an AI call and debit its credits" })
  async recordUsage(@CurrentUser() user: AuthUser, @Body() dto: RecordAiUsageDto) {
    return this.credits.recordUsage(user.sub, dto);
  }

  @Get("usage")
  @ApiOperation({ summary: "Paginated AI usage history" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  async getUsage(
    @CurrentUser() user: AuthUser,
    @Query("page") page = 1,
    @Query("limit") limit = 20
  ) {
    return this.credits.getUsage(user.sub, Number(page), Number(limit));
  }

  // --- Admin-only endpoints ---

  @Post("admin/grant/:userId")
  @UseGuards(RolesGuard)
  @Roles("admin")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Grant credits to a user (admin only)" })
  async grant(
    @CurrentUser() admin: AuthUser,
    @Param("userId") userId: string,
    @Body() dto: TopupDto
  ) {
    return this.credits.grant(
      userId,
      dto.amount,
      dto.reason ?? "Admin grant",
      admin.sub
    );
  }
}
