import { prisma as db } from '../lib/prisma.js';
import { assertTestUrl } from './testUrl.js';

export { assertTestUrl, db };

export async function resetTestDb(): Promise<void> {
	const url = process.env.TEST_DATABASE_URL ?? '';
	assertTestUrl(url);
	if (
		process.env.DEVELOPMENT_DATABASE_URL === undefined ||
		process.env.DATABASE_URL !== url
	)
		throw new Error('Run tests through npm test');
	await db.$transaction([
		db.score.deleteMany(),
		db.find.deleteMany(),
		db.round.deleteMany(),
		db.target.deleteMany(),
		db.level.deleteMany(),
	]);
}
