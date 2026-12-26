import { prisma as db } from '../lib/prisma.js';
export { db };

export function assertTestUrl(url: string): void {
	if (!url) throw new Error('TEST_DATABASE_URL is required');
	const parsed = new URL(url);
	if (
		!['postgres:', 'postgresql:'].includes(parsed.protocol) ||
		!['127.0.0.1', '[::1]', 'localhost'].includes(parsed.hostname) ||
		!/^\/[\w-]+_test$/.test(parsed.pathname) ||
		!['', '?schema=public'].includes(parsed.search) ||
		parsed.hash ||
		!url.split('?')[0].endsWith(parsed.pathname) ||
		url.includes('\\')
	)
		throw new Error(
			'TEST_DATABASE_URL must point to a dedicated local PostgreSQL database ending in _test',
		);
	const development = process.env.DEVELOPMENT_DATABASE_URL;
	if (
		development &&
		decodeURIComponent(new URL(development).pathname) === parsed.pathname
	)
		throw new Error('Test and development databases must differ');
}

export async function resetTestDb(): Promise<void> {
	const url = process.env.TEST_DATABASE_URL ?? '';
	assertTestUrl(url);
	if (process.env.DATABASE_URL !== url)
		throw new Error('Run tests through npm test');
	await db.$transaction([
		db.score.deleteMany(),
		db.find.deleteMany(),
		db.round.deleteMany(),
		db.target.deleteMany(),
		db.level.deleteMany(),
	]);
}
