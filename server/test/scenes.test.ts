import { beforeEach, expect, it, vi } from 'vitest';

import { scenes, seedScenes, validateScene } from '../prisma/scenes.js';
import { assertTestUrl, db, resetTestDb } from './database.js';

beforeEach(resetTestDb);
it('refuses ordinary databases', () =>
	expect(() => assertTestUrl('postgresql://localhost/waldo')).toThrow());
it.each([
	'',
	'postgresql://remote/waldo_test',
	'postgresql://localhost/waldo_test?database=waldo',
])('refuses unsafe URL %s', (url) =>
	expect(() => assertTestUrl(url)).toThrow(),
);
it('rejects empty rosters', () =>
	expect(() => validateScene({ ...scenes[0], targets: [] })).toThrow());
it('rejects duplicate IDs and invalid geometry', () => {
	const scene = scenes[0];
	const target = scene.targets[0];
	for (const change of [
		{ minX: NaN },
		{ maxX: 2 },
		{ maxY: target.minY },
		{ anchorY: 0 },
	])
		expect(() =>
			validateScene({ ...scene, targets: [{ ...target, ...change }] }),
		).toThrow();
	expect(() =>
		validateScene({ ...scene, targets: [target, target] }),
	).toThrow();
});
it('seeds each level and target exactly once', async () => {
	await seedScenes(db);
	await seedScenes(db);
	expect(await db.level.count()).toBe(3);
	expect(await db.target.count()).toBe(
		scenes.reduce((n, s) => n + s.targets.length, 0),
	);
});

it('refuses the development database even with a test suffix', () => {
	vi.stubEnv('DEVELOPMENT_DATABASE_URL', 'postgresql://localhost/app_test');
	try {
		expect(() => assertTestUrl('postgresql://127.0.0.1/app_test')).toThrow(
			'Test and development databases must differ',
		);
	} finally {
		vi.unstubAllEnvs();
	}
});

it('requires a launcher snapshot before clearing game rows', async () => {
	await seedScenes(db);
	try {
		vi.stubEnv('DEVELOPMENT_DATABASE_URL', undefined);
		await expect(resetTestDb()).rejects.toThrow('Run tests through npm test');
		expect(await db.level.count()).toBe(scenes.length);

		vi.stubEnv('DEVELOPMENT_DATABASE_URL', '');
		await resetTestDb();
		expect(await db.level.count()).toBe(0);
	} finally {
		vi.unstubAllEnvs();
	}
});
