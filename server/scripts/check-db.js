import { prisma } from '../src/db.js';

try {
  await prisma.$queryRaw`SELECT 1`;
  console.log('PostgreSQL connection succeeded.');
} catch (error) {
  console.error('PostgreSQL connection failed:', error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
