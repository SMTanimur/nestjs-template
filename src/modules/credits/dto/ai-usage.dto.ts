import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsInt, IsOptional, IsString, Min } from "class-validator";

export class RecordAiUsageDto {
  @ApiProperty({ example: "zai", description: "AI provider" })
  @IsString()
  provider!: string;

  @ApiProperty({ example: "glm-5.2" })
  @IsString()
  model!: string;

  @ApiProperty({ example: 120, minimum: 0 })
  @IsInt()
  @Min(0)
  prompt_tokens!: number;

  @ApiProperty({ example: 480, minimum: 0 })
  @IsInt()
  @Min(0)
  completion_tokens!: number;

  @ApiProperty({ example: 25, minimum: 1, description: "Credits consumed by this call" })
  @IsInt()
  @Min(1)
  credits_used!: number;

  @ApiPropertyOptional({ example: "success", enum: ["success", "failed", "refunded"] })
  @IsOptional()
  @IsEnum(["success", "failed", "refunded"])
  status?: "success" | "failed" | "refunded";

  @ApiPropertyOptional({ example: "Upstream timeout" })
  @IsOptional()
  @IsString()
  error_message?: string;
}
