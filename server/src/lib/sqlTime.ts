import { Prisma } from '@prisma/client';

/**
 * Canonical UTC timestamp expression for raw SQL writes and comparisons on
 * Prisma `TIMESTAMP(3)` (without time zone) columns so values match Prisma's
 * UTC semantics regardless of PostgreSQL session `TimeZone`.
 */
export const SQL_UTC_NOW = Prisma.raw("(NOW() AT TIME ZONE 'UTC')");

/**
 * Canonical UTC calendar date expression for raw SQL comparisons on `DATE`
 * columns (such as `donors.last_donation_date`).
 */
export const SQL_UTC_TODAY = Prisma.raw("((NOW() AT TIME ZONE 'UTC')::date)");
