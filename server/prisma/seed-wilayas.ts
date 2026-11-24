import dotenv from 'dotenv';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { seedWilayas } from './wilayas-seed';

// Load server/.env only if DATABASE_URL is not already set in environment
if (!process.env.DATABASE_URL) {
  dotenv.config({ path: path.resolve(__dirname, '../.env') });
}

const prisma = new PrismaClient();

async function main() {
  console.log('📍 Seeding all 58 Algerian Wilayas (standalone upsert)...');
  await seedWilayas(prisma);
  const count = await prisma.wilaya.count();
  console.log(`✅ Successfully seeded/updated Wilayas. Total Wilayas in DB: ${count}`);
}

main()
  .catch((e) => {
    console.error('❌ Error seeding wilayas:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
