import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsInt, IsOptional, IsString, Min } from "class-validator";

export class TopupDto {
  @ApiProperty({ example: 1000, minimum: 1, description: "Credits to add" })
  @IsInt()
  @Min(1)
  amount!: number;

  @ApiPropertyOptional({ example: "Purchased Pro pack" })
  @IsOptional()
  @IsString()
  reason?: string;
}
