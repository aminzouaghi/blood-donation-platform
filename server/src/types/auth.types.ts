import { Role } from '@prisma/client';

export interface AuthUserPayload {
  userId: string;
  email: string;
  role: Role;
  organizationId?: string | null;
}
