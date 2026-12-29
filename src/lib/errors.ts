export interface ErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;
  public readonly errors: ErrorDetail[];

  constructor(
    message: string,
    options: {
      statusCode?: number;
      code?: string;
      isOperational?: boolean;
      errors?: ErrorDetail[];
      cause?: unknown;
    } = {}
  ) {
    super(
      message,
      options.cause !== undefined ? { cause: options.cause } : undefined
    );
    this.name = this.constructor.name;
    this.statusCode = options.statusCode ?? 500;
    this.code = options.code ?? "INTERNAL_ERROR";
    this.isOperational = options.isOperational ?? true;
    this.errors = options.errors ?? [];
  }
}

export class BadRequestError extends AppError {
  constructor(
    message = "Bad request",
    errors: ErrorDetail[] = [],
    code = "BAD_REQUEST"
  ) {
    super(message, { statusCode: 400, code, errors });
  }
}

export class ValidationError extends AppError {
  constructor(message = "Validation failed", errors: ErrorDetail[] = []) {
    super(message, { statusCode: 400, code: "VALIDATION_ERROR", errors });
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required", code = "UNAUTHORIZED") {
    super(message, { statusCode: 401, code });
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message = "You do not have permission to perform this action",
    code = "FORBIDDEN"
  ) {
    super(message, { statusCode: 403, code });
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found", code = "NOT_FOUND") {
    super(message, { statusCode: 404, code });
  }
}

export class ConflictError extends AppError {
  constructor(
    message = "Resource conflict",
    errors: ErrorDetail[] = [],
    code = "CONFLICT"
  ) {
    super(message, { statusCode: 409, code, errors });
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = "Too many requests. Please try again later.") {
    super(message, { statusCode: 429, code: "TOO_MANY_REQUESTS" });
  }
}

export class PaymentError extends AppError {
  constructor(
    message = "Payment processing failed",
    errors: ErrorDetail[] = [],
    statusCode = 400
  ) {
    super(message, { statusCode, code: "PAYMENT_ERROR", errors });
  }
}

export class ExternalServiceError extends AppError {
  constructor(
    message = "External service unavailable",
    cause?: unknown,
    statusCode = 502
  ) {
    super(message, { statusCode, code: "EXTERNAL_SERVICE_ERROR", cause });
  }
}
