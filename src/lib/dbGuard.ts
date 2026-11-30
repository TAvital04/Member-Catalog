/**
 * @file dbGuard.ts
 * @description Ensures production deployments never silently fall back to ephemeral
 * in-memory stores when PostgreSQL is unavailable.
 */

export function isProductionDbRequired(): boolean {
  return process.env.NODE_ENV === "production";
}

export function productionDbUnavailableResponse() {
  return Response.json(
    {
      success: false,
      error: "Database is unavailable. Configure DATABASE_URL for production persistence.",
    },
    { status: 503 }
  );
}
