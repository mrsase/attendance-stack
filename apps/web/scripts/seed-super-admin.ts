// apps/web/scripts/seed-super-admin.ts

import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import { prisma } from '@repo/db';
import { hashPassword } from '@/lib/password';

loadEnv({ path: resolve(process.cwd(), '../../packages/db/.env') });
loadEnv({ path: resolve(process.cwd(), '.env.local'), override: false });
loadEnv({ path: resolve(process.cwd(), '../../.env'), override: false });

const SUPER_ADMIN_EMAIL = 'ali.goli@fourmind.co';
const SUPER_ADMIN_NAME = 'Ali Goli';
const DEFAULT_PASSWORD = '12345678';
const ORG_NAME = 'Fourmind';

async function ensureOrganization() {
  return prisma.organization.upsert({
    where: { name: ORG_NAME },
    update: {},
    create: { name: ORG_NAME },
  });
}

async function ensureUser(orgId: string) {
  const passwordHash = await hashPassword(DEFAULT_PASSWORD);

  const user = await prisma.user.upsert({
    where: { email: SUPER_ADMIN_EMAIL },
    update: {
      name: SUPER_ADMIN_NAME,
      orgId,
      isActive: true,
      passwordHash,
    },
    create: {
      orgId,
      email: SUPER_ADMIN_EMAIL,
      name: SUPER_ADMIN_NAME,
      passwordHash,
      isActive: true,
    },
  });

  const hasRole = await prisma.roleAssignment.findFirst({
    where: { userId: user.id, role: 'SUPER_ADMIN' },
  });

  if (!hasRole) {
    await prisma.roleAssignment.create({
      data: {
        userId: user.id,
        role: 'SUPER_ADMIN',
      },
    });
  }

  return user;
}

async function main() {
  console.log('Creating super admin…');
  const org = await ensureOrganization();
  const user = await ensureUser(org.id);
  console.log(`Super admin ready: ${user.email} (org: ${org.name}). Default password: ${DEFAULT_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
