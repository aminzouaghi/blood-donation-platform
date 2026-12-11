import { prisma } from '../lib/prisma.js';

export const ACCOUNT_RECOVERY_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface RecoveryWindowInfo {
  deletedAt: Date;
  permanentDeleteAt: Date;
  daysRemaining: number;
  isExpired: boolean;
}

export function getRecoveryWindowInfo(
  deletedAt: Date,
  now: Date = new Date()
): RecoveryWindowInfo {
  const permanentDeleteAt = new Date(
    deletedAt.getTime() + ACCOUNT_RECOVERY_DAYS * MS_PER_DAY
  );
  const remainingMs = permanentDeleteAt.getTime() - now.getTime();
  const isExpired = remainingMs <= 0;
  const daysRemaining = isExpired ? 0 : Math.ceil(remainingMs / MS_PER_DAY);

  return {
    deletedAt,
    permanentDeleteAt,
    daysRemaining,
    isExpired,
  };
}

/**
 * Permanently deletes a user account and all associated records
 * (alerts, OTP codes, audit logs, donor profile, responses, donations).
 */
export async function permanentlyDeleteUser(
  userId: string,
  email: string
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.requestAlert.deleteMany({
      where: {
        recipientType: 'DONOR',
        recipientId: userId,
      },
    });

    await tx.emailVerificationCode.deleteMany({
      where: { email: email.toLowerCase() },
    });

    await tx.auditLog.deleteMany({
      where: {
        OR: [{ actorUserId: userId }, { entityId: userId }],
      },
    });

    await tx.user.delete({
      where: { id: userId },
    });
  });
}

/**
 * Finds and permanently deletes all soft-deleted user accounts whose
 * 30-day recovery window has elapsed.
 */
export async function purgeExpiredDeletedAccounts(): Promise<number> {
  const cutoffDate = new Date(Date.now() - ACCOUNT_RECOVERY_DAYS * MS_PER_DAY);

  const expiredUsers = await prisma.user.findMany({
    where: {
      deletedAt: {
        not: null,
        lte: cutoffDate,
      },
    },
    select: {
      id: true,
      email: true,
    },
  });

  let purgedCount = 0;
  for (const user of expiredUsers) {
    try {
      await permanentlyDeleteUser(user.id, user.email);
      purgedCount += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      console.error(
        `[account-purge] Failed to permanently delete expired user ${user.id}: ${msg}`
      );
    }
  }

  return purgedCount;
}
