import { PrismaClient, Role, OrganizationType, BloodType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting Blood Network database seeding...');

  // 1. Wilayas (All 58 Algerian Wilayas + neighbors)
  console.log('📍 Seeding all 58 Wilayas and neighbor relationships...');
  const ALGERIA_WILAYAS_DATA = [
    { code: 1, name: 'Adrar', nameAr: 'أدرار' },
    { code: 2, name: 'Chlef', nameAr: 'الشلف' },
    { code: 3, name: 'Laghouat', nameAr: 'الأغواط' },
    { code: 4, name: 'Oum El Bouaghi', nameAr: 'أم البواقي' },
    { code: 5, name: 'Batna', nameAr: 'باتنة' },
    { code: 6, name: 'Béjaïa', nameAr: 'بجاية' },
    { code: 7, name: 'Biskra', nameAr: 'بسكرة' },
    { code: 8, name: 'Béchar', nameAr: 'بشار' },
    { code: 9, name: 'Blida', nameAr: 'البليدة' },
    { code: 10, name: 'Bouira', nameAr: 'البويرة' },
    { code: 11, name: 'Tamanrasset', nameAr: 'تمنراست' },
    { code: 12, name: 'Tébessa', nameAr: 'تبسة' },
    { code: 13, name: 'Tlemcen', nameAr: 'تلمسان' },
    { code: 14, name: 'Tiaret', nameAr: 'تيارت' },
    { code: 15, name: 'Tizi Ouzou', nameAr: 'تيزي وزو' },
    { code: 16, name: 'Alger', nameAr: 'الجزائر' },
    { code: 17, name: 'Djelfa', nameAr: 'الجلفة' },
    { code: 18, name: 'Jijel', nameAr: 'جيجل' },
    { code: 19, name: 'Sétif', nameAr: 'سطيف' },
    { code: 20, name: 'Saïda', nameAr: 'سعيدة' },
    { code: 21, name: 'Skikda', nameAr: 'سكيكدة' },
    { code: 22, name: 'Sidi Bel Abbès', nameAr: 'سيدي بلعباس' },
    { code: 23, name: 'Annaba', nameAr: 'عنابة' },
    { code: 24, name: 'Guelma', nameAr: 'قالمة' },
    { code: 25, name: 'Constantine', nameAr: 'قسنطينة' },
    { code: 26, name: 'Médéa', nameAr: 'المدية' },
    { code: 27, name: 'Mostaganem', nameAr: 'مستغانم' },
    { code: 28, name: "M'Sila", nameAr: 'المسيلة' },
    { code: 29, name: 'Mascara', nameAr: 'معسكر' },
    { code: 30, name: 'Ouargla', nameAr: 'ورقلة' },
    { code: 31, name: 'Oran', nameAr: 'وهران' },
    { code: 32, name: 'El Bayadh', nameAr: 'البيض' },
    { code: 33, name: 'Illizi', nameAr: 'إليزي' },
    { code: 34, name: 'Bordj Bou Arréridj', nameAr: 'برج بوعريريج' },
    { code: 35, name: 'Boumerdès', nameAr: 'بومرداس' },
    { code: 36, name: 'El Tarf', nameAr: 'الطارف' },
    { code: 37, name: 'Tindouf', nameAr: 'تندوف' },
    { code: 38, name: 'Tissemsilt', nameAr: 'تيسمسيلت' },
    { code: 39, name: 'El Oued', nameAr: 'الوادي' },
    { code: 40, name: 'Khenchela', nameAr: 'خنشلة' },
    { code: 41, name: 'Souk Ahras', nameAr: 'سوق أهراس' },
    { code: 42, name: 'Tipaza', nameAr: 'تيبازة' },
    { code: 43, name: 'Mila', nameAr: 'ميلة' },
    { code: 44, name: 'Aïn Defla', nameAr: 'عين الدفلى' },
    { code: 45, name: 'Naâma', nameAr: 'النعامة' },
    { code: 46, name: 'Aïn Témouchent', nameAr: 'عين تموشنت' },
    { code: 47, name: 'Ghardaïa', nameAr: 'غرداية' },
    { code: 48, name: 'Relizane', nameAr: 'غليزان' },
    { code: 49, name: 'Timimoun', nameAr: 'تيميمون' },
    { code: 50, name: 'Bordj Badji Mokhtar', nameAr: 'برج باجي مختار' },
    { code: 51, name: 'Ouled Djellal', nameAr: 'أولاد جلال' },
    { code: 52, name: 'Béni Abbès', nameAr: 'بني عباس' },
    { code: 53, name: 'In Salah', nameAr: 'إن صالح' },
    { code: 54, name: 'In Guezzam', nameAr: 'إن قزام' },
    { code: 55, name: 'Touggourt', nameAr: 'تقرت' },
    { code: 56, name: 'Djanet', nameAr: 'جانت' },
    { code: 57, name: "El M'Ghair", nameAr: 'المغير' },
    { code: 58, name: 'El Meniaa', nameAr: 'المنيعة' }
  ];

  for (const w of ALGERIA_WILAYAS_DATA) {
    await prisma.wilaya.upsert({
      where: { code: w.code },
      update: {
        name: w.name,
        nameAr: w.nameAr
      },
      create: {
        code: w.code,
        name: w.name,
        nameAr: w.nameAr
      }
    });
  }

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

  // 6. Blood Stock
  console.log('🩸 Seeding Blood Stock...');
  const stockData = [
    // CTS Constantine Stock
    { organizationId: ctsConstantine.id, bloodType: BloodType.O_NEG, unitsAvailable: 4 },
    { organizationId: ctsConstantine.id, bloodType: BloodType.O_POS, unitsAvailable: 15 },
    { organizationId: ctsConstantine.id, bloodType: BloodType.A_POS, unitsAvailable: 8 },
    { organizationId: ctsConstantine.id, bloodType: BloodType.B_POS, unitsAvailable: 6 },
    { organizationId: ctsConstantine.id, bloodType: BloodType.AB_POS, unitsAvailable: 2 },

    // EPH Didouche Stock
    { organizationId: ephDidouche.id, bloodType: BloodType.O_POS, unitsAvailable: 3 },
    { organizationId: ephDidouche.id, bloodType: BloodType.A_NEG, unitsAvailable: 2 },
    { organizationId: ephDidouche.id, bloodType: BloodType.B_NEG, unitsAvailable: 1 },

    // EPH Mila Stock
    { organizationId: ephMila.id, bloodType: BloodType.O_NEG, unitsAvailable: 1 },
    { organizationId: ephMila.id, bloodType: BloodType.A_POS, unitsAvailable: 6 },
    { organizationId: ephMila.id, bloodType: BloodType.B_POS, unitsAvailable: 5 }
  ];

  for (const s of stockData) {
    await prisma.bloodStock.upsert({
      where: {
        organizationId_bloodType: {
          organizationId: s.organizationId,
          bloodType: s.bloodType
        }
      },
      update: { unitsAvailable: s.unitsAvailable },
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
