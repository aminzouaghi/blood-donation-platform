import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { signToken } from '../lib/jwt.js';
import { DonorRegisterInput, LoginInput, UpdateDonorProfileInput } from '../schemas/auth.schemas.js';

export const registerDonor = async (req: Request, res: Response): Promise<void> => {
  const { email, password, bloodType, wilayaCode, lat, lng, phone } = req.body as DonorRegisterInput;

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

  // 4. Create user and donor profile inside a transaction
  const result = await prisma.$transaction(async (tx) => {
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
        lastDonationDate: result.donor.lastDonationDate,
      },
    },
  });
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
          phone: currentDonor.phone,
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
      phone: updatedDonor.phone,
      isAvailable: updatedDonor.isAvailable,
      lastDonationDate: updatedDonor.lastDonationDate,
    },
  });
};
