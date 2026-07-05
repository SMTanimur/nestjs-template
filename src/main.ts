import { NestFactory } from "@nestjs/core";
import { ValidationPipe, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";
import type { EnvConfig } from "./config/env-validation";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService<EnvConfig>);
  const port = config.get<number>("PORT") ?? 4000;
  const corsOrigin = config.get<string>("CORS_ORIGIN") ?? "http://localhost:3000";

  // Security headers. CORS allows the Next.js frontend to call the API.
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: corsOrigin,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  });

  // Global route prefix so every endpoint lives under /api/...
  app.setGlobalPrefix("api");

  // Swagger docs at /api/docs
  const swaggerConfig = new DocumentBuilder()
    .setTitle("Web Builder API")
    .setDescription(
      "NestJS + Mongoose + Swagger backend with JWT auth and token-credit subscription."
    )
    .setVersion("0.1.0")
    .addBearerAuth(
      { type: "http", scheme: "bearer", bearerFormat: "JWT", in: "header" },
      "access-token"
    )
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("api/docs", app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  await app.listen(port);
  Logger.log(`🚀 API listening on http://localhost:${port}/api`, "Bootstrap");
  Logger.log(`📘 Swagger UI at  http://localhost:${port}/api/docs`, "Bootstrap");
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("Failed to bootstrap:", err);
  process.exit(1);
});
