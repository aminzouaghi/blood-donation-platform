import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { BloodType, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { signToken } from '../lib/jwt.js';
import {
  RegisterOrganizationInput,
  VerifyOrganizationInput,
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
export const registerOrganization = async (req: Request, res: Response): Promise<void> => {
  const {
    name,
    type,
    wilayaCode,
    lat,
    lng,
    phone,
    managerEmail,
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

  // 4. Create organization and manager user in a single transaction
  const result = await prisma.$transaction(async (tx) => {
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
      },
    },
  });
};

/**
 * List organizations (with verification & geography filters)
 */
export const getOrganizations = async (req: Request, res: Response): Promise<void> => {
  const isSuperAdmin = req.user?.role === Role.SUPER_ADMIN;
  const { verified, type, wilaya } = req.query;

  const whereClause: any = {};

  // Non-super_admin users can only view verified organizations
  if (!isSuperAdmin) {
    whereClause.isVerified = true;
  } else if (verified !== undefined) {
    whereClause.isVerified = verified === 'true';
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
    },
    orderBy: [{ isVerified: 'asc' }, { createdAt: 'desc' }],
  });

  res.json({ organizations });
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

  // Non-super_admins cannot view unverified orgs unless they are staff/manager of it
  const isAuthorized =
    org.isVerified ||
    req.user?.role === Role.SUPER_ADMIN ||
    req.user?.organizationId === org.id;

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

  const updatedOrg = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.update({
      where: { id },
      data: { isVerified },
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
        oldValues: { isVerified: currentOrg.isVerified },
        newValues: { isVerified },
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
 * Get staff members of an organization
 */
export const getOrganizationStaff = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;

  // Authorization check: Only SUPER_ADMIN or members of this org can view staff
  const isSuperAdmin = req.user?.role === Role.SUPER_ADMIN;
  const isOrgMember = req.user?.organizationId === id;

  if (!isSuperAdmin && !isOrgMember) {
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
