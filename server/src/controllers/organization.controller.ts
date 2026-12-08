import { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { BloodType, EmailOtpPurpose, Role, RequestStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { signToken } from '../lib/jwt.js';
import { verifyEmailOtp } from '../services/otp.service.js';
import {
  RegisterOrganizationInput,
  VerifyOrganizationInput,
  ArchiveOrganizationInput,
  CreateStaffInput,
  UpdateOrganizationInput,
} from '../schemas/organization.schemas.js';

// All 8 blood types to initialize in stock upon verification
const ALL_BLOOD_TYPES: BloodType[] = [
  BloodType.A_POS,
  BloodType.A_NEG,
  BloodType.B_POS,
  BloodType.B_NEG,
  BloodType.AB_POS,
  BloodType.AB_NEG,
  BloodType.O_POS,
  BloodType.O_NEG,
];

/**
 * Register a new Hospital or CTS along with its manager account
 */
export const registerOrganization = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
  const {
    name,
    type,
    wilayaCode,
    lat,
    lng,
    phone,
    managerEmail,
    verificationCode,
    managerPassword,
  } = req.body as RegisterOrganizationInput;

  // 1. Check if manager email is already registered
  const existingUser = await prisma.user.findUnique({
    where: { email: managerEmail.toLowerCase() },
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

  // 3. Hash manager password
  const passwordHash = await bcrypt.hash(managerPassword, 10);

  // 4. Verify OTP, create organization and manager user in a single transaction
  const result = await prisma.$transaction(async (tx) => {
    await verifyEmailOtp(managerEmail, EmailOtpPurpose.REGISTER_ORG, verificationCode, {
      consume: true,
      tx,
    });

    const org = await tx.organization.create({
      data: {
        name,
        type,
        wilayaCode,
        lat,
        lng,
        phone,
        isVerified: false, // New organizations always require super_admin verification
      },
    });

    const manager = await tx.user.create({
      data: {
        email: managerEmail.toLowerCase(),
        passwordHash,
        role: Role.ORG_MANAGER,
        organizationId: org.id,
      },
    });

    // Record audit log
    await tx.auditLog.create({
      data: {
        actorUserId: manager.id,
        entityName: 'organization',
        entityId: org.id,
        action: 'ORG_REGISTERED',
        newValues: {
          name: org.name,
          type: org.type,
          wilayaCode: org.wilayaCode,
          managerEmail: manager.email,
        },
      },
    });

    return { org, manager };
  });

  // 5. Generate token for immediate manager session
  const token = signToken({
    userId: result.manager.id,
    email: result.manager.email,
    role: result.manager.role,
    organizationId: result.org.id,
  });

  res.status(201).json({
    message: 'Organization registered successfully and is pending super_admin verification.',
    token,
    user: {
      id: result.manager.id,
      email: result.manager.email,
      role: result.manager.role,
      organization: {
        id: result.org.id,
        name: result.org.name,
        type: result.org.type,
        wilayaCode: result.org.wilayaCode,
        isVerified: result.org.isVerified,
        suspendedAt: result.org.suspendedAt,
      },
    },
  });
  } catch (err) {
    next(err);
  }
};

/**
 * List organizations (with verification, archive & geography filters)
 */
export const getOrganizations = async (req: Request, res: Response): Promise<void> => {
  const isSuperAdmin = req.user?.role === Role.SUPER_ADMIN;
  const { verified, type, wilaya, status } = req.query;

  const whereClause: any = {};

  // Non-super_admin users can only view verified and non-archived organizations
  if (!isSuperAdmin) {
    whereClause.isVerified = true;
    whereClause.archivedAt = null;
  } else {
    if (status === 'archived') {
      whereClause.archivedAt = { not: null };
    } else {
      // Default for super_admin: exclude archived unless explicitly requested
      whereClause.archivedAt = null;
      if (verified !== undefined) {
        whereClause.isVerified = verified === 'true';
      }
    }
  }

  if (type) {
    whereClause.type = type;
  }

  if (wilaya) {
    whereClause.wilayaCode = Number(wilaya);
  }

  const organizations = await prisma.organization.findMany({
    where: whereClause,
    include: {
      wilaya: {
        select: {
          code: true,
          name: true,
          nameAr: true,
        },
      },
      _count: {
        select: {
          users: true,
          bloodRequests: true,
        },
      },
      ...(isSuperAdmin
        ? {
            users: {
              where: { role: Role.ORG_MANAGER },
              select: { email: true },
              take: 1,
            },
          }
        : {}),
    },
    orderBy: [{ isVerified: 'asc' }, { createdAt: 'desc' }],
  });

  const formatted = organizations.map((org: any) => {
    const { users, ...rest } = org;
    if (isSuperAdmin) {
      return {
        ...rest,
        managerEmail: users?.[0]?.email || null,
      };
    }
    return rest;
  });

  res.json({ organizations: formatted });
};

/**
 * Get organization details by ID
 */
export const getOrganizationById = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;

  const org = await prisma.organization.findUnique({
    where: { id },
    include: {
      wilaya: true,
      _count: {
        select: {
          users: true,
          bloodRequests: true,
        },
      },
    },
  });

  if (!org) {
    res.status(404).json({ error: 'Organization not found.' });
    return;
  }

  const isSuperAdmin = req.user?.role === Role.SUPER_ADMIN;
  const isOwnMember = req.user?.organizationId === org.id;

  // Non-super_admins cannot view archived orgs under any circumstances
  if (org.archivedAt && !isSuperAdmin) {
    res.status(403).json({
      code: 'ORG_ARCHIVED',
      message: 'تم رفض طلب مؤسستك أو أرشفتها. للاستفسار تواصل مع إدارة المنصة.',
    });
    return;
  }

  // Non-super_admins cannot view unverified orgs unless they are staff/manager of it
  const isAuthorized = org.isVerified || isSuperAdmin || isOwnMember;

  if (!isAuthorized) {
    res.status(403).json({ error: 'This organization is pending verification and is not publicly accessible.' });
    return;
  }

  res.json({ organization: org });
};

/**
 * Super Admin: Verify or Revoke Organization status
 */
export const verifyOrganization = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const { isVerified } = req.body as VerifyOrganizationInput;

  const currentOrg = await prisma.organization.findUnique({
    where: { id },
  });

  if (!currentOrg) {
    res.status(404).json({ error: 'Organization not found.' });
    return;
  }

  // Idempotent: If isVerified=false and currentOrg is already unverified, no change and no new audit log
  if (!isVerified && !currentOrg.isVerified) {
    res.json({
      message: 'Organization verification revoked.',
      organization: currentOrg,
    });
    return;
  }

  const updatedOrg = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.update({
      where: { id },
      data: {
        isVerified,
        suspendedAt: isVerified ? null : new Date(),
      },
    });

    // If verifying, initialize zero-unit stock entries for all 8 blood types if not yet present
    if (isVerified) {
      for (const bloodType of ALL_BLOOD_TYPES) {
        await tx.bloodStock.upsert({
          where: {
            organizationId_bloodType: {
              organizationId: id,
              bloodType,
            },
          },
          update: {},
          create: {
            organizationId: id,
            bloodType,
            unitsAvailable: 0,
          },
        });
      }
    }

    // Record audit log
    await tx.auditLog.create({
      data: {
        actorUserId: req.user!.userId,
        entityName: 'organization',
        entityId: id,
        action: isVerified ? 'ORG_VERIFIED' : 'ORG_UNVERIFIED',
        oldValues: {
          isVerified: currentOrg.isVerified,
          suspendedAt: currentOrg.suspendedAt,
        },
        newValues: {
          isVerified,
          suspendedAt: org.suspendedAt,
        },
      },
    });

    return org;
  });

  res.json({
    message: isVerified
      ? 'Organization successfully verified and activated.'
      : 'Organization verification revoked.',
    organization: updatedOrg,
  });
};

/**
 * Super Admin: Archive organization (reject / soft-delete)
 */
export const archiveOrganization = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const { reason } = req.body as ArchiveOrganizationInput;

  const outcome = await prisma.$transaction(async (tx) => {
    const lockedOrgs = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "organizations"
      WHERE "id" = ${id}::uuid
      FOR UPDATE
    `;

    if (lockedOrgs.length === 0) {
      return { kind: 'not_found' as const };
    }

    const currentOrg = await tx.organization.findUnique({
      where: { id },
    });

    if (!currentOrg) {
      return { kind: 'not_found' as const };
    }

    // Idempotent: If already archived, return existing state without duplicate audit log
    if (currentOrg.archivedAt) {
      return { kind: 'already_archived' as const, organization: currentOrg };
    }

    // Check active blood requests under the FOR UPDATE lock to serialize with request creation
    const activeRequestsCount = await tx.bloodRequest.count({
      where: {
        organizationId: id,
        status: RequestStatus.OPEN,
      },
    });

    if (activeRequestsCount > 0) {
      return { kind: 'active_requests' as const, activeRequestsCount };
    }

    const org = await tx.organization.update({
      where: { id },
      data: {
        isVerified: false,
        suspendedAt: currentOrg.isVerified ? new Date() : currentOrg.suspendedAt,
        archivedAt: new Date(),
        archiveReason: reason?.trim() || null,
      },
    });

    // Record audit log
    await tx.auditLog.create({
      data: {
        actorUserId: req.user!.userId,
        entityName: 'organization',
        entityId: id,
        action: 'ORG_ARCHIVED',
        oldValues: {
          isVerified: currentOrg.isVerified,
          suspendedAt: currentOrg.suspendedAt,
          archivedAt: currentOrg.archivedAt,
          archiveReason: currentOrg.archiveReason,
        },
        newValues: {
          isVerified: false,
          suspendedAt: org.suspendedAt,
          archivedAt: org.archivedAt,
          archiveReason: org.archiveReason,
        },
      },
    });

    return { kind: 'archived' as const, organization: org };
  });

  if (outcome.kind === 'not_found') {
    res.status(404).json({ error: 'Organization not found.' });
    return;
  }

  if (outcome.kind === 'already_archived') {
    res.json({
      message: 'المؤسسة مؤرشفة بالفعل.',
      organization: outcome.organization,
    });
    return;
  }

  if (outcome.kind === 'active_requests') {
    res.status(409).json({
      error: `لا يمكن أرشفة المؤسسة لوجود ${outcome.activeRequestsCount} طلب دم نشط حالياً. يرجى معالجة الطلبات أو إلغاؤها أولاً.`,
      activeRequestsCount: outcome.activeRequestsCount,
    });
    return;
  }

  res.json({
    message: 'تمت أرشفة المؤسسة بنجاح.',
    organization: outcome.organization,
  });
};

/**
 * Super Admin: Restore archived organization
 */
export const restoreOrganization = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;

  const currentOrg = await prisma.organization.findUnique({
    where: { id },
  });

  if (!currentOrg) {
    res.status(404).json({ error: 'Organization not found.' });
    return;
  }

  // Idempotent: If not archived, return current state without duplicate audit log
  if (!currentOrg.archivedAt) {
    res.json({
      message: 'المؤسسة غير مؤرشفة بالفعل.',
      organization: currentOrg,
    });
    return;
  }

  const updatedOrg = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.update({
      where: { id },
      data: {
        isVerified: false,
        archivedAt: null,
        archiveReason: null,
      },
    });

    // Record audit log
    await tx.auditLog.create({
      data: {
        actorUserId: req.user!.userId,
        entityName: 'organization',
        entityId: id,
        action: 'ORG_RESTORED',
        oldValues: {
          isVerified: currentOrg.isVerified,
          archivedAt: currentOrg.archivedAt,
          archiveReason: currentOrg.archiveReason,
        },
        newValues: {
          isVerified: false,
          archivedAt: null,
          archiveReason: null,
        },
      },
    });

    return org;
  });

  res.json({
    message: 'تمت استعادة المؤسسة بنجاح وهي الآن قيد التدقيق وبانتظار التوثيق.',
    organization: updatedOrg,
  });
};

/**
 * Get staff members of an organization
 */
export const getOrganizationStaff = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;

  // Authorization check: Only SUPER_ADMIN or ORG_MANAGER of this org can view staff
  const isSuperAdmin = req.user?.role === Role.SUPER_ADMIN;
  const isOrgManager = req.user?.role === Role.ORG_MANAGER && req.user?.organizationId === id;

  if (!isSuperAdmin && !isOrgManager) {
    res.status(403).json({ error: 'You are not authorized to view this organization’s staff.' });
    return;
  }

  const staff = await prisma.user.findMany({
    where: { organizationId: id },
    select: {
      id: true,
      email: true,
      role: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'asc' },
  });

  res.json({ staff });
};

/**
 * Org Manager or Super Admin: Add a staff member (ORG_STAFF)
 */
export const createStaffMember = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const { email, password } = req.body as CreateStaffInput;

  // Authorization check: Must be SUPER_ADMIN or ORG_MANAGER of this org
  const isSuperAdmin = req.user?.role === Role.SUPER_ADMIN;
  const isOrgManager = req.user?.role === Role.ORG_MANAGER && req.user?.organizationId === id;

  if (!isSuperAdmin && !isOrgManager) {
    res.status(403).json({ error: 'Only organization managers can add staff members.' });
    return;
  }

  // Check if email already in use
  const existingUser = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });

  if (existingUser) {
    res.status(409).json({ error: 'This email is already registered.' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const newStaff = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: email.toLowerCase(),
        passwordHash,
        role: Role.ORG_STAFF,
        organizationId: id,
      },
      select: {
        id: true,
        email: true,
        role: true,
        organizationId: true,
        createdAt: true,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: req.user!.userId,
        entityName: 'user',
        entityId: user.id,
        action: 'STAFF_MEMBER_CREATED',
        newValues: { email: user.email, role: user.role, organizationId: id },
      },
    });

    return user;
  });

  res.status(201).json({
    message: 'Staff member added successfully.',
    staff: newStaff,
  });
};

/**
 * Update organization basic info
 */
export const updateOrganization = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const updates = req.body as UpdateOrganizationInput;

  const isSuperAdmin = req.user?.role === Role.SUPER_ADMIN;
  const isOrgManager = req.user?.role === Role.ORG_MANAGER && req.user?.organizationId === id;

  if (!isSuperAdmin && !isOrgManager) {
    res.status(403).json({ error: 'You are not authorized to update this organization.' });
    return;
  }

  const currentOrg = await prisma.organization.findUnique({ where: { id } });
  if (!currentOrg) {
    res.status(404).json({ error: 'Organization not found.' });
    return;
  }

  const updatedOrg = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.update({
      where: { id },
      data: updates,
    });

    await tx.auditLog.create({
      data: {
        actorUserId: req.user!.userId,
        entityName: 'organization',
        entityId: id,
        action: 'ORG_UPDATED',
        oldValues: {
          name: currentOrg.name,
          phone: currentOrg.phone,
          wilayaCode: currentOrg.wilayaCode,
        },
        newValues: updates,
      },
    });

    return org;
  });

  res.json({
    message: 'Organization updated successfully.',
    organization: updatedOrg,
  });
};
