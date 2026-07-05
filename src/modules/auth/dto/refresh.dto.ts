import { ApiProperty } from "@nestjs/swagger";
import { IsString } from "class-validator";

export class RefreshDto {
  @ApiProperty({ example: "eyJhbGciOiJIUzI1NiIs...", description: "The refresh token returned at login" })
  @IsString()
  refresh_token!: string;
}
