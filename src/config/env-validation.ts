import { plainToInstance, Type } from "class-transformer";
import {
  IsEnum,
  IsNumber,
  IsString,
  Min,
  validateSync,
} from "class-validator";

/**
 * Validated environment variables. Loaded once at bootstrap; accessed via
 * `ConfigService`. Unknown/missing vars throw at startup instead of failing
 * mysteriously at runtime.
 */
enum NodeEnv {
  Development = "development",
  Production = "production",
  Test = "test",
}

export class EnvConfig {
  @IsString()
  MONGODB_URI!: string;

  @IsString()
  JWT_ACCESS_SECRET!: string;

  @IsString()
  JWT_REFRESH_SECRET!: string;

  @IsString()
  JWT_ACCESS_TTL = "15m";

  @IsString()
  JWT_REFRESH_TTL = "7d";

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  PORT = 4000;

  @IsString()
  CORS_ORIGIN = "http://localhost:3000";

  @IsEnum(NodeEnv)
  NODE_ENV: NodeEnv = NodeEnv.Development;
}

export function validateEnv(config: Record<string, unknown>) {
  const transformed = plainToInstance(EnvConfig, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(transformed, { skipMissingProperties: false });
  if (errors.length > 0) {
    const messages = errors
      .map((e) => `  • ${e.property}: ${Object.values(e.constraints ?? {}).join(", ")}`)
      .join("\n");
    throw new Error(`\nInvalid environment configuration:\n${messages}\n`);
  }
  return transformed;
}
