import { HttpException, HttpStatus } from "@nestjs/common";

/**
 * Thrown when a debit would leave the wallet balance below zero.
 * Maps to HTTP 402 Payment Required so clients can prompt for a top-up.
 */
export class InsufficientCreditsException extends HttpException {
  constructor(currentBalance: number, requested: number) {
    super(
      {
        status_code: HttpStatus.PAYMENT_REQUIRED,
        message: `Insufficient credits: requested ${requested}, available ${currentBalance}`,
        error: "Insufficient Credits",
        current_balance: currentBalance,
        requested,
      },
      HttpStatus.PAYMENT_REQUIRED
    );
  }
}

/**
 * Thrown when a concurrent debit raced and the optimistic-lock retry budget
 * was exhausted. Maps to HTTP 409 Conflict.
 */
export class WalletConflictException extends HttpException {
  constructor() {
    super(
      {
        status_code: HttpStatus.CONFLICT,
        message:
          "Credit wallet update conflicted. Please retry the request.",
        error: "Wallet Conflict",
      },
      HttpStatus.CONFLICT
    );
  }
}
