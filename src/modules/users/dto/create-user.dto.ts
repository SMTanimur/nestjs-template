import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from "class-validator";

export class CreateUserDto {
  @ApiProperty({ example: "alice@example.com", description: "Unique email" })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: "supersecret", minLength: 8, description: "Plaintext password (hashed at rest)" })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiPropertyOptional({ example: "Alice", description: "Display name" })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ enum: ["user", "admin"], default: "user" })
  @IsOptional()
  @IsEnum(["user", "admin"])
  role?: "user" | "admin";
}
