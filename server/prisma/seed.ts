import { PrismaClient, Role, OrganizationType, BloodType } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { seedWilayas } from './wilayas-seed';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting Blood Network database seeding...');

  // 1. Wilayas (All 58 Algerian Wilayas + neighbors)
  console.log('📍 Seeding all 58 Wilayas and neighbor relationships...');
  await seedWilayas(prisma);

  const wilaya25 = { code: 25 };
  const wilaya43 = { code: 43 };
  const wilaya21 = { code: 21 };

  // Neighbor relationships (Round 3 escalation support)
  const neighbors = [
    { wilayaCode: 25, neighborCode: 43 },
    { wilayaCode: 43, neighborCode: 25 },
    { wilayaCode: 25, neighborCode: 21 },
    { wilayaCode: 21, neighborCode: 25 }
  ];

  for (const n of neighbors) {
    await prisma.wilayaNeighbor.upsert({
      where: {
        wilayaCode_neighborCode: {
          wilayaCode: n.wilayaCode,
          neighborCode: n.neighborCode
        }
      },
      update: {},
      create: n
    });
  }

  // 2. Default App Settings
  console.log('⚙️ Seeding App Settings...');
  const defaultSettings = [
    { key: 'round_1_radius_km', value: '20', description: 'Radius for round 1 alerts in km' },
    { key: 'round_2_radius_km', value: '50', description: 'Radius for round 2 alerts in km' },
    { key: 'wait_time_minutes_critical', value: '10', description: 'Wait time before escalation for critical requests' },
    { key: 'wait_time_minutes_high', value: '30', description: 'Wait time before escalation for high requests' },
    { key: 'wait_time_minutes_medium', value: '60', description: 'Wait time before escalation for medium requests' },
    { key: 'wait_time_minutes_low', value: '120', description: 'Wait time before escalation for low requests' },
    { key: 'org_reservation_timeout_minutes', value: '60', description: 'Expiry timeout in minutes for non-confirmed reservations from organizations' },
    { key: 'min_days_between_donations', value: '90', description: 'Minimum days required between two consecutive blood donations' }
  ];

  for (const setting of defaultSettings) {
    await prisma.appSetting.upsert({
      where: { key: setting.key },
      update: { value: setting.value, description: setting.description },
      create: setting
    });
  }

  // Reviewable platform stock thresholds (create missing only, do not overwrite existing)
  const stockThresholdSettings = [
    {
      key: 'stock_critical_threshold',
      value: '2',
      description: 'Default platform critical stock threshold (reviewable)'
    },
    {
      key: 'stock_low_threshold',
      value: '5',
      description: 'Default platform low stock threshold (reviewable)'
    }
  ];

  for (const setting of stockThresholdSettings) {
    await prisma.appSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting
    });
  }

  // Hash standard password for testing
  const passwordHash = await bcrypt.hash('Password123!', 10);
  const adminPasswordHash = await bcrypt.hash('AdminPassword123!', 10);

  // 3. Super Admin
  console.log('👑 Seeding Super Admin...');
  await prisma.user.upsert({
    where: { email: 'admin@bloodnetwork.dz' },
    update: {},
    create: {
      email: 'admin@bloodnetwork.dz',
      passwordHash: adminPasswordHash,
      role: Role.SUPER_ADMIN
    }
  });

  // 4. Organizations (1 CTS and 2 Hospitals in Constantine & Mila)
  console.log('🏥 Seeding Organizations...');

  // Org 1: CTS Constantine
  const ctsConstantine = await prisma.organization.upsert({
    where: { id: '11111111-1111-1111-1111-111111111111' },
    update: {},
    create: {
      id: '11111111-1111-1111-1111-111111111111',
      name: 'Centre de Transfusion Sanguine (CTS) - CHU Ibn Badis Constantine',
      type: OrganizationType.CTS,
      wilayaCode: wilaya25.code,
      lat: 36.3622,
      lng: 6.6210,
      phone: '+21331885000',
      isVerified: true
    }
  });

  // Org 2: EPH Didouche Mourad (Constantine)
  const ephDidouche = await prisma.organization.upsert({
    where: { id: '22222222-2222-2222-2222-222222222222' },
    update: {},
    create: {
      id: '22222222-2222-2222-2222-222222222222',
      name: 'EPH Didouche Mourad Constantine',
      type: OrganizationType.HOSPITAL,
      wilayaCode: wilaya25.code,
      lat: 36.4520,
      lng: 6.6340,
      phone: '+21331902200',
      isVerified: true
    }
  });

  // Org 3: EPH Frères Maghlaoui (Mila)
  const ephMila = await prisma.organization.upsert({
    where: { id: '33333333-3333-3333-3333-333333333333' },
    update: {},
    create: {
      id: '33333333-3333-3333-3333-333333333333',
      name: 'EPH Frères Maghlaoui Mila',
      type: OrganizationType.HOSPITAL,
      wilayaCode: wilaya43.code,
      lat: 36.4501,
      lng: 6.2644,
      phone: '+21331475500',
      isVerified: true
    }
  });

  // 5. Organization Staff & Managers
  console.log('👨‍⚕️ Seeding Organization Staff...');
  await prisma.user.upsert({
    where: { email: 'manager.cts@bloodnetwork.dz' },
    update: {},
    create: {
      email: 'manager.cts@bloodnetwork.dz',
      passwordHash,
      role: Role.ORG_MANAGER,
      organizationId: ctsConstantine.id
    }
  });

  await prisma.user.upsert({
    where: { email: 'staff.didouche@bloodnetwork.dz' },
    update: {},
    create: {
      email: 'staff.didouche@bloodnetwork.dz',
      passwordHash,
      role: Role.ORG_STAFF,
      organizationId: ephDidouche.id
    }
  });

  await prisma.user.upsert({
    where: { email: 'staff.mila@bloodnetwork.dz' },
    update: {},
    create: {
      email: 'staff.mila@bloodnetwork.dz',
      passwordHash,
      role: Role.ORG_STAFF,
      organizationId: ephMila.id
    }
  });

  // 6. Blood Stock (all 8 blood types for all 3 orgs, create missing only without overwriting existing balances)
  console.log('🩸 Seeding Blood Stock...');
  const stockData = [
    // CTS Constantine Stock (abundant: 15, 8, 6 | low: 4, 3 | critical: 2, 1, 0)
    { organizationId: ctsConstantine.id, bloodType: BloodType.A_POS, unitsAvailable: 8 },
    { organizationId: ctsConstantine.id, bloodType: BloodType.A_NEG, unitsAvailable: 3 },
    { organizationId: ctsConstantine.id, bloodType: BloodType.B_POS, unitsAvailable: 6 },
    { organizationId: ctsConstantine.id, bloodType: BloodType.B_NEG, unitsAvailable: 0 },
    { organizationId: ctsConstantine.id, bloodType: BloodType.AB_POS, unitsAvailable: 2 },
    { organizationId: ctsConstantine.id, bloodType: BloodType.AB_NEG, unitsAvailable: 1 },
    { organizationId: ctsConstantine.id, bloodType: BloodType.O_POS, unitsAvailable: 15 },
    { organizationId: ctsConstantine.id, bloodType: BloodType.O_NEG, unitsAvailable: 4 },

    // EPH Didouche Stock (abundant: 9 | low: 5, 4, 3 | critical: 2, 2, 1, 0)
    { organizationId: ephDidouche.id, bloodType: BloodType.A_POS, unitsAvailable: 9 },
    { organizationId: ephDidouche.id, bloodType: BloodType.A_NEG, unitsAvailable: 2 },
    { organizationId: ephDidouche.id, bloodType: BloodType.B_POS, unitsAvailable: 5 },
    { organizationId: ephDidouche.id, bloodType: BloodType.B_NEG, unitsAvailable: 1 },
    { organizationId: ephDidouche.id, bloodType: BloodType.AB_POS, unitsAvailable: 4 },
    { organizationId: ephDidouche.id, bloodType: BloodType.AB_NEG, unitsAvailable: 0 },
    { organizationId: ephDidouche.id, bloodType: BloodType.O_POS, unitsAvailable: 3 },
    { organizationId: ephDidouche.id, bloodType: BloodType.O_NEG, unitsAvailable: 2 },

    // EPH Mila Stock (abundant: 12, 7, 6 | low: 5, 3 | critical: 2, 1, 0)
    { organizationId: ephMila.id, bloodType: BloodType.A_POS, unitsAvailable: 6 },
    { organizationId: ephMila.id, bloodType: BloodType.A_NEG, unitsAvailable: 3 },
    { organizationId: ephMila.id, bloodType: BloodType.B_POS, unitsAvailable: 5 },
    { organizationId: ephMila.id, bloodType: BloodType.B_NEG, unitsAvailable: 2 },
    { organizationId: ephMila.id, bloodType: BloodType.AB_POS, unitsAvailable: 7 },
    { organizationId: ephMila.id, bloodType: BloodType.AB_NEG, unitsAvailable: 0 },
    { organizationId: ephMila.id, bloodType: BloodType.O_POS, unitsAvailable: 12 },
    { organizationId: ephMila.id, bloodType: BloodType.O_NEG, unitsAvailable: 1 }
  ];

  for (const s of stockData) {
    await prisma.bloodStock.upsert({
      where: {
        organizationId_bloodType: {
          organizationId: s.organizationId,
          bloodType: s.bloodType
        }
      },
      update: {},
      create: s
    });
  }

  // 7. Donors with different blood types and realistic locations
  console.log('🩸 Seeding Donors...');
  const donorsData = [
    {
      email: 'karim.onegat@example.dz',
      bloodType: BloodType.O_NEG, // Universal donor
      wilayaCode: 25,
      lat: 36.3150, // Zouaghi, Constantine (~5.5 km from CHU)
      lng: 6.6230,
      phone: '+213550112233',
      isAvailable: true,
      lastDonationDate: new Date('2026-06-15') // Eligible (> 90 days ago)
    },
    {
      email: 'amina.opos@example.dz',
      bloodType: BloodType.O_POS,
      wilayaCode: 25,
      lat: 36.2460, // Ali Mendjeli Nouvelle Ville (~14 km from CHU)
      lng: 6.5710,
      phone: '+213661223344',
      isAvailable: true,
      lastDonationDate: new Date('2026-09-30') // Ineligible (too recent)
    },
    {
      email: 'yassine.apos@example.dz',
      bloodType: BloodType.A_POS,
      wilayaCode: 25,
      lat: 36.4150, // Hamma Bouziane (~6 km from Didouche Mourad)
      lng: 6.5950,
      phone: '+213770334455',
      isAvailable: true,
      lastDonationDate: new Date('2026-04-10') // Eligible
    },
    {
      email: 'nadia.bneg@example.dz',
      bloodType: BloodType.B_NEG,
      wilayaCode: 43,
      lat: 36.4480, // Mila Centre (~1.5 km from EPH Mila)
      lng: 6.2610,
      phone: '+213555445566',
      isAvailable: true,
      lastDonationDate: null // Never donated, eligible
    },
    {
      email: 'samir.abpos@example.dz',
      bloodType: BloodType.AB_POS,
      wilayaCode: 43,
      lat: 36.1633, // Chelghoum Laïd, Mila (~35 km from Mila, ~50 km from Constantine)
      lng: 6.1667,
      phone: '+213660556677',
      isAvailable: false, // Donor marked themselves unavailable
      lastDonationDate: new Date('2026-01-20')
    }
  ];

  for (const d of donorsData) {
    const user = await prisma.user.upsert({
      where: { email: d.email },
      update: {},
      create: {
        email: d.email,
        passwordHash,
        role: Role.DONOR
      }
    });

    await prisma.donor.upsert({
      where: { userId: user.id },
      update: {
        bloodType: d.bloodType,
        wilayaCode: d.wilayaCode,
        lat: d.lat,
        lng: d.lng,
        phone: d.phone,
        isAvailable: d.isAvailable,
        lastDonationDate: d.lastDonationDate
      },
      create: {
        userId: user.id,
        bloodType: d.bloodType,
        wilayaCode: d.wilayaCode,
        lat: d.lat,
        lng: d.lng,
        phone: d.phone,
        isAvailable: d.isAvailable,
        lastDonationDate: d.lastDonationDate
      }
    });
  }

  console.log('✅ Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
