import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { EmailOtpPurpose, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { sendOtpEmail } from './email.service.js';

export const OTP_EXPIRY_MINUTES = 15;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const OTP_MAX_ATTEMPTS = 5;

const createOtpError = (status: number, code: string, message: string, extra?: Record<string, unknown>) => {
  const err: any = new Error(message);
  err.status = status;
  err.code = code;
  if (extra) {
    Object.assign(err, extra);
  }
  return err;
};

export interface IssueOtpResult {
  expiresInMinutes: number;
  resendAfterSeconds: number;
  deliveredVia: 'smtp' | 'console';
  previewCode?: string;
}

export const issueEmailOtp = async (
  rawEmail: string,
  purpose: EmailOtpPurpose
): Promise<IssueOtpResult> => {
  const email = rawEmail.trim().toLowerCase();

  // Enforce resend cooldown per email + purpose
  const latest = await prisma.emailVerificationCode.findFirst({
    where: { email, purpose, usedAt: null },
    orderBy: { createdAt: 'desc' },
  });

  if (latest) {
    const elapsedSeconds = Math.floor((Date.now() - latest.createdAt.getTime()) / 1000);
    if (elapsedSeconds < OTP_RESEND_COOLDOWN_SECONDS) {
      const retryAfterSeconds = OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds;
      throw createOtpError(
        429,
        'OTP_COOLDOWN',
        `Please wait ${retryAfterSeconds} seconds before requesting a new code.`,
        { retryAfterSeconds }
      );
    }
  }

  // Generate 6-digit numeric code
  const code = crypto.randomInt(100000, 1000000).toString();
  const codeHash = await bcrypt.hash(code, 10);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  // Invalidate any previous unused codes for this email & purpose
  await prisma.$transaction([
    prisma.emailVerificationCode.updateMany({
      where: { email, purpose, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.emailVerificationCode.create({
      data: {
        email,
        purpose,
        codeHash,
        expiresAt,
      },
    }),
  ]);

  const delivery = await sendOtpEmail(email, code, purpose);

  return {
    expiresInMinutes: OTP_EXPIRY_MINUTES,
    resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    deliveredVia: delivery.deliveredVia,
    ...(delivery.previewCode ? { previewCode: delivery.previewCode } : {}),
  };
};

export const verifyEmailOtp = async (
  rawEmail: string,
  purpose: EmailOtpPurpose,
  rawCode: string,
  options?: { consume?: boolean; tx?: Prisma.TransactionClient }
): Promise<void> => {
  const email = rawEmail.trim().toLowerCase();
  const code = rawCode.trim();
  const db = options?.tx ?? prisma;

  const record = await db.emailVerificationCode.findFirst({
    where: {
      email,
      purpose,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!record) {
    throw createOtpError(
      400,
      'OTP_INVALID_OR_EXPIRED',
      'Verification code is invalid or has expired.'
    );
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    throw createOtpError(
      429,
      'OTP_MAX_ATTEMPTS',
      'Too many invalid verification attempts. Please request a new code.'
    );
  }

  const isMatch = await bcrypt.compare(code, record.codeHash);
  if (!isMatch) {
    const nextAttempts = record.attempts + 1;
    await prisma.emailVerificationCode.update({
      where: { id: record.id },
      data: {
        attempts: nextAttempts,
        ...(nextAttempts >= OTP_MAX_ATTEMPTS ? { usedAt: new Date() } : {}),
      },
    });

    if (nextAttempts >= OTP_MAX_ATTEMPTS) {
      throw createOtpError(
        429,
        'OTP_MAX_ATTEMPTS',
        'Too many invalid verification attempts. Please request a new code.'
      );
    }

    throw createOtpError(400, 'OTP_INVALID', 'Invalid verification code.');
  }

  if (options?.consume !== false) {
    const updated = await db.emailVerificationCode.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    if (updated.count === 0) {
      throw createOtpError(
        400,
        'OTP_INVALID_OR_EXPIRED',
        'Verification code is invalid or has expired.'
      );
    }
  }
};
