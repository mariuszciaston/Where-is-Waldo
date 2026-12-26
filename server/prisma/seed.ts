import { prisma } from '../lib/prisma.js';
import { seedScenes } from './scenes.js';
try {
	await seedScenes(prisma);
} finally {
	await prisma.$disconnect();
}
