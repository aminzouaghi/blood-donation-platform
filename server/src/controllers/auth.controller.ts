import { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { EmailOtpPurpose, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { signToken } from '../lib/jwt.js';
import { issueEmailOtp, verifyEmailOtp } from '../services/otp.service.js';
import {
  DonorRegisterInput,
  ForgotPasswordInput,
  LoginInput,
  ResetPasswordInput,
  SendRegistrationCodeInput,
  UpdateDonorProfileInput,
  VerifyResetCodeInput,
} from '../schemas/auth.schemas.js';

export const sendRegistrationCode = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, purpose } = req.body as SendRegistrationCodeInput;
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      res.status(409).json({ error: 'This email is already registered.' });
      return;
    }

    const otpPurpose =
      purpose === 'REGISTER_ORG'
        ? EmailOtpPurpose.REGISTER_ORG
        : EmailOtpPurpose.REGISTER_DONOR;

    const result = await issueEmailOtp(normalizedEmail, otpPurpose);

    res.json({
      message: 'Verification code sent successfully.',
      expiresInMinutes: result.expiresInMinutes,
      resendAfterSeconds: result.resendAfterSeconds,
      ...(result.previewCode ? { previewCode: result.previewCode } : {}),
    });
  } catch (err) {
    next(err);
  }
};

export const registerDonor = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
  const { email, verificationCode, password, bloodType, wilayaCode, lat, lng, phone } =
    req.body as DonorRegisterInput;

  // 1. Check if email already registered
  const existingUser = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });

  if (existingUser) {
    res.status(409).json({ error: 'This email is already registered.' });
    return;
  }

  // 2. Verify wilaya exists
  const wilaya = await prisma.wilaya.findUnique({
    where: { code: wilayaCode },
  });

  if (!wilaya) {
    res.status(400).json({ error: `Wilaya code ${wilayaCode} is not valid in the system.` });
    return;
  }

  // 3. Hash password
  const passwordHash = await bcrypt.hash(password, 10);

  // 4. Verify OTP, create user and donor profile inside a transaction
  const result = await prisma.$transaction(async (tx) => {
    await verifyEmailOtp(email, EmailOtpPurpose.REGISTER_DONOR, verificationCode, {
      consume: true,
      tx,
    });

    const user = await tx.user.create({
      data: {
        email: email.toLowerCase(),
        passwordHash,
        role: Role.DONOR,
      },
    });

    const donor = await tx.donor.create({
      data: {
        userId: user.id,
        bloodType,
        wilayaCode,
        lat,
        lng,
        phone,
        isAvailable: true,
      },
    });

    // Record registration audit log
    await tx.auditLog.create({
      data: {
        actorUserId: user.id,
        entityName: 'donor',
        entityId: user.id,
        action: 'DONOR_REGISTERED',
        newValues: { email: user.email, bloodType, wilayaCode },
      },
    });

    return { user, donor };
  });

  // 5. Generate JWT token
  const token = signToken({
    userId: result.user.id,
    email: result.user.email,
    role: result.user.role,
  });

  res.status(201).json({
    message: 'Donor registered successfully.',
    token,
    user: {
      id: result.user.id,
      email: result.user.email,
      role: result.user.role,
      donor: {
        bloodType: result.donor.bloodType,
        wilayaCode: result.donor.wilayaCode,
        phone: result.donor.phone,
        isAvailable: result.donor.isAvailable,
        emailAlertsEnabled: result.donor.emailAlertsEnabled,
        lastDonationDate: result.donor.lastDonationDate,
      },
    },
  });
  } catch (err) {
    next(err);
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body as LoginInput;

  // 1. Find user by email with relations
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          type: true,
          wilayaCode: true,
          isVerified: true,
          suspendedAt: true,
          archivedAt: true,
        },
      },
      donorProfile: {
        select: {
          bloodType: true,
          wilayaCode: true,
          phone: true,
          isAvailable: true,
          emailAlertsEnabled: true,
          lastDonationDate: true,
        },
      },
    },
  });

  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  // 2. Verify password hash
  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  // 3. Block login if user belongs to an archived organization
  if (
    (user.role === Role.ORG_MANAGER || user.role === Role.ORG_STAFF) &&
    user.organization?.archivedAt
  ) {
    res.status(403).json({
      code: 'ORG_ARCHIVED',
      message: 'تم رفض طلب مؤسستك أو أرشفتها. للاستفسار تواصل مع إدارة المنصة.',
    });
    return;
  }

  // 4. Generate JWT token
  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    organizationId: user.organizationId,
  });

  res.json({
    message: 'Login successful.',
    token,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      organization: user.organization,
      donor: user.donorProfile,
    },
  });
};

export const getMe = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.userId },
    select: {
      id: true,
      email: true,
      role: true,
      organizationId: true,
      createdAt: true,
      organization: {
        select: {
          id: true,
          name: true,
          type: true,
          wilayaCode: true,
          phone: true,
          isVerified: true,
          suspendedAt: true,
          archivedAt: true,
        },
      },
      donorProfile: {
        select: {
          bloodType: true,
          wilayaCode: true,
          lat: true,
          lng: true,
          phone: true,
          isAvailable: true,
          emailAlertsEnabled: true,
          lastDonationDate: true,
        },
      },
    },
  });

  if (!user) {
    res.status(404).json({ error: 'User profile not found.' });
    return;
  }

  if (
    (user.role === Role.ORG_MANAGER || user.role === Role.ORG_STAFF) &&
    user.organization?.archivedAt
  ) {
    res.status(403).json({
      code: 'ORG_ARCHIVED',
      message: 'تم رفض طلب مؤسستك أو أرشفتها. للاستفسار تواصل مع إدارة المنصة.',
    });
    return;
  }

  res.json({
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId,
      createdAt: user.createdAt,
      organization: user.organization,
      donor: user.donorProfile,
    },
  });
};

export const updateDonorProfile = async (req: Request, res: Response): Promise<void> => {
  if (!req.user || req.user.role !== Role.DONOR) {
    res.status(403).json({ error: 'Only donors can update their donor profile.' });
    return;
  }

  const updates = req.body as UpdateDonorProfileInput;

  if (updates.wilayaCode !== undefined) {
    const wilaya = await prisma.wilaya.findUnique({
      where: { code: updates.wilayaCode },
    });
    if (!wilaya) {
      res.status(400).json({ error: `Wilaya code ${updates.wilayaCode} is not valid in the system.` });
      return;
    }
  }

  const currentDonor = await prisma.donor.findUnique({
    where: { userId: req.user.userId },
  });

  if (!currentDonor) {
    res.status(404).json({ error: 'Donor record not found.' });
    return;
  }

  const updatedDonor = await prisma.$transaction(async (tx) => {
    const donor = await tx.donor.update({
      where: { userId: req.user!.userId },
      data: updates,
    });

    await tx.auditLog.create({
      data: {
        actorUserId: req.user!.userId,
        entityName: 'donor',
        entityId: req.user!.userId,
        action: 'DONOR_PROFILE_UPDATED',
        oldValues: {
          isAvailable: currentDonor.isAvailable,
          emailAlertsEnabled: currentDonor.emailAlertsEnabled,
          phone: currentDonor.phone,
          wilayaCode: currentDonor.wilayaCode,
          lat: currentDonor.lat,
          lng: currentDonor.lng,
        },
        newValues: updates,
      },
    });

    return donor;
  });

  res.json({
    message: 'Donor profile updated successfully.',
    donor: {
      bloodType: updatedDonor.bloodType,
      wilayaCode: updatedDonor.wilayaCode,
      lat: updatedDonor.lat,
      lng: updatedDonor.lng,
      phone: updatedDonor.phone,
      isAvailable: updatedDonor.isAvailable,
      emailAlertsEnabled: updatedDonor.emailAlertsEnabled,
      lastDonationDate: updatedDonor.lastDonationDate,
    },
  });
};

export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email } = req.body as ForgotPasswordInput;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true },
    });

    let previewCode: string | undefined;
    if (user) {
      const result = await issueEmailOtp(user.email, EmailOtpPurpose.PASSWORD_RESET);
      previewCode = result.previewCode;
    }

    res.json({
      message: 'If an account exists with this email, a verification code has been sent.',
      ...(previewCode ? { previewCode } : {}),
    });
  } catch (err) {
    next(err);
  }
};

export const verifyResetCode = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, code } = req.body as VerifyResetCodeInput;

    await verifyEmailOtp(email, EmailOtpPurpose.PASSWORD_RESET, code, {
      consume: false,
    });

    res.json({
      valid: true,
      message: 'Verification code is valid.',
    });
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, code, newPassword } = req.body as ResetPasswordInput;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true },
    });

    if (!user) {
      res.status(400).json({
        error: 'Verification code is invalid or has expired.',
        code: 'OTP_INVALID_OR_EXPIRED',
      });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await prisma.$transaction(async (tx) => {
      await verifyEmailOtp(normalizedEmail, EmailOtpPurpose.PASSWORD_RESET, code, {
        consume: true,
        tx,
      });

      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: user.id,
          entityName: 'user',
          entityId: user.id,
          action: 'PASSWORD_RESET',
          newValues: { email: user.email },
        },
      });
    });

    res.json({
      message: 'Password has been reset successfully.',
    });
  } catch (err) {
    next(err);
  }
};
