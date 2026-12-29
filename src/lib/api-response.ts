import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "./errors";
import { createModuleLogger } from "./logger";

const log = createModuleLogger("api");

export function jsonSuccess<T>(
  data: T,
  options?: { message?: string; status?: number; meta?: Record<string, unknown> }
) {
  return NextResponse.json(
    {
      success: true,
      message: options?.message ?? "OK",
      data,
      ...(options?.meta ? { meta: options.meta } : {}),
    },
    { status: options?.status ?? 200 }
  );
}

export function jsonError(err: unknown, context?: string) {
  if (err instanceof AppError) {
    return NextResponse.json(
      {
        success: false,
        code: err.code,
        error: err.message,
        ...(err.errors.length > 0 ? { errors: err.errors } : {}),
      },
      { status: err.statusCode }
    );
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        success: false,
        code: "VALIDATION_ERROR",
        error: err.issues[0]?.message ?? "Validation failed",
        errors: err.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  log.error({ err, context }, "Unhandled API error");
  return NextResponse.json(
    {
      success: false,
      code: "INTERNAL_ERROR",
      error: "An unexpected server error occurred",
    },
    { status: 500 }
  );
}
