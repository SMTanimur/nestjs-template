import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsInt, IsOptional, IsString, Min } from "class-validator";

export class DebitDto {
  @ApiProperty({ example: 50, minimum: 1, description: "Credits to spend" })
  @IsInt()
  @Min(1)
  amount!: number;

  @ApiProperty({ example: "AI chat completion" })
  @IsString()
  reason!: string;

  @ApiPropertyOptional({ example: "ai-call-abc123", description: "Correlation id (e.g. an ai-usage id)" })
  @IsOptional()
  @IsString()
  reference?: string;
}
