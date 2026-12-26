import request from 'supertest';
import { beforeEach, expect, it } from 'vitest';

import type { Level } from '../src/contracts.js';

import { seedScenes } from '../prisma/scenes.js';
import { createApp } from '../src/app.js';
import { db, resetTestDb } from './database.js';

beforeEach(async () => {
	await resetTestDb();
	await seedScenes(db);
});

it('catalog hides answers and establishes ownership', async () => {
	const r: { body: Level[]; headers: Record<string, string | string[]> } =
		await request(createApp()).get('/api/levels').expect(200);
	expect(r.body).toHaveLength(3);
	expect(Object.keys(r.body[0].targets[0]).sort()).toEqual(['id', 'name']);
	expect(r.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
	expect(r.headers['set-cookie'][0]).toMatch(/SameSite=Lax/i);
	expect(r.headers['set-cookie'][0]).toMatch(/Max-Age=/i);
	expect(r.headers['cache-control']).toBe('no-store');
});

it('only lists active rounds for the current browser', async () => {
	const app = createApp();
	const browser = request.agent(app);
	const first = await browser.get('/api/levels').expect(200);
	const ownerId = first.headers['set-cookie'][0].split(';')[0].split('=')[1];
	const round = await db.round.create({ data: { levelId: 'beach', ownerId } });
	await db.round.create({
		data: { levelId: 'skiing', ownerId, status: 'abandoned' },
	});
	const resumed = await browser.get('/api/levels').expect(200);
	expect((resumed.body as Level[]).map((level) => level.activeRoundId)).toEqual(
		[round.id, null, null],
	);
	const other = await request(app).get('/api/levels').expect(200);
	expect(other.body).toEqual(first.body);
});
