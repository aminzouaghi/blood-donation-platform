export type Role = 'SUPER_ADMIN' | 'ORG_MANAGER' | 'ORG_STAFF' | 'DONOR';

export type OrganizationType = 'HOSPITAL' | 'CTS';

export type BloodType =
  | 'A_POS'
  | 'A_NEG'
  | 'B_POS'
  | 'B_NEG'
  | 'AB_POS'
  | 'AB_NEG'
  | 'O_POS'
  | 'O_NEG';

export interface DonorProfile {
  bloodType: BloodType;
  wilayaCode: number;
  phone: string;
  isAvailable: boolean;
  emailAlertsEnabled?: boolean;
  lastDonationDate: string | null;
  lat?: number;
  lng?: number;
}

export interface OrganizationProfile {
  id: string;
  name: string;
  type: OrganizationType;
  wilayaCode: number;
  phone?: string;
  isVerified: boolean;
  suspendedAt?: string | null;
  archivedAt?: string | null;
  archiveReason?: string | null;
}

export interface User {
  id: string;
  email: string;
  role: Role;
  organizationId?: string | null;
  organization?: OrganizationProfile | null;
  donor?: DonorProfile | null;
}

export interface AuthResponse {
  message: string;
  token: string;
  user: User;
}

export interface Wilaya {
  code: number;
  name: string;
  nameAr: string;
}

export interface StaffMember {
  id: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface OrganizationDetail extends OrganizationProfile {
  lat: number;
  lng: number;
  createdAt: string;
  managerEmail?: string | null;
  wilaya?: Wilaya;
  _count?: {
    users: number;
    bloodRequests: number;
  };
}
