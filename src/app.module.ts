import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { MongooseModule } from "@nestjs/mongoose";
import { APP_FILTER, APP_GUARD, APP_PIPE } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { EnvConfig, validateEnv } from "./config/env-validation";
import { SnakeCasePlugin } from "./common/plugins/snake-case.plugin";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { AuthModule } from "./modules/auth/auth.module";
import { UsersModule } from "./modules/users/users.module";
import { CreditsModule } from "./modules/credits/credits.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    MongooseModule.forRootAsync({
      useFactory: (config: ConfigService<EnvConfig>) => ({
        uri: config.get<string>("MONGODB_URI"),
        // Apply the snake_case global plugin to every schema created after
        // connection. This makes `user.createdAt` round-trip to `created_at`
        // in MongoDB without per-schema boilerplate.
        connectionFactory: (connection) => {
          connection.plugin(SnakeCasePlugin);
          return connection;
        },
        serverSelectionTimeoutMS: 10000,
      }),
      inject: [ConfigService],
    }),
    AuthModule,
    UsersModule,
    CreditsModule,
  ],
  providers: [
    // Global validation: strip unknown props + transform DTOs.
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    },
    // Global snake_case error envelope.
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    // Global JWT guard — routes opt out with @Public().
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
