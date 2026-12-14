import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const pw = await bcrypt.hash('Password@123', 10);
  const users = [
    { name: 'Asha Admin', email: 'admin@gatekeeper.local', role: 'ADMIN' as const },
    { name: 'Harish Host', email: 'host1@gatekeeper.local', role: 'HOST' as const },
    { name: 'Hema Host', email: 'host2@gatekeeper.local', role: 'HOST' as const },
    { name: 'Gopal Guard', email: 'guard@gatekeeper.local', role: 'GUARD' as const },
  ];
  for (const u of users) await prisma.user.upsert({ where: { email: u.email }, update: {}, create: { ...u, passwordHash: pw } });

  await prisma.badge.createMany({ data: Array.from({ length: 20 }, (_, i) => ({ number: `B-${String(i + 1).padStart(3, '0')}` })), skipDuplicates: true });

  const rooms = [
    { name: 'Everest', floor: '3', capacity: 10, amenities: ['TV', 'VC', 'Whiteboard'] },
    { name: 'K2', floor: '3', capacity: 4, amenities: ['TV'] },
    { name: 'Kanchenjunga', floor: '4', capacity: 6, amenities: ['VC', 'Whiteboard'] },
    { name: 'Nanda Devi', floor: '4', capacity: 2, amenities: [] },
  ];
  for (const r of rooms) await prisma.room.upsert({ where: { name: r.name }, update: {}, create: r });

  console.log('Seeded. Login with any of', users.map((u) => u.email).join(', '), '/ Password@123');
}

main().finally(() => prisma.$disconnect());
