import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { Request, Response } from "express";

/**
 * Emits a uniform snake_case error envelope for every unhandled exception:
 *
 *   {
 *     "status_code": 400,
 *     "message": "email must be an email",
 *     "error": "Bad Request"
 *   }
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status: number;
    let message: string;
    let error: string;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === "string") {
        message = res;
      } else if (Array.isArray((res as { message?: unknown }).message)) {
        // class-validator returns message as string[] — join it.
        message = ((res as { message: string[] }).message).join("; ");
      } else {
        message =
          (res as { message?: string }).message ?? exception.message;
      }
      error = (res as { error?: string }).error ?? exception.name;
    } else {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      message = "Internal server error";
      error = "Internal Server Error";
      // Log the real error server-side; don't leak details to the client.
      this.logger.error(
        `Unhandled exception on ${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : String(exception)
      );
    }

    response.status(status).json({
      status_code: status,
      message,
      error,
    });
  }
}
