import request from 'supertest';
import { beforeEach, expect, it } from 'vitest';

import type { Round } from '../src/contracts.js';

import { seedScenes } from '../prisma/scenes.js';
import { createApp } from '../src/app.js';
import { db, resetTestDb } from './database.js';

const startPath = '/api/levels/beach/rounds';
beforeEach(async () => {
	await resetTestDb();
	await seedScenes(db);
});

it('concurrent starts resume one timed round and restore only owned markers', async () => {
	let time = Date.UTC(2026, 0, 1);
	const app = createApp(() => new Date(time));
	const browser = request.agent(app);
	const other = request.agent(app);
	await browser.get('/api/levels').expect(200);
	await other.get('/api/levels').expect(200);
	const start = async () =>
		(await browser.post(startPath).expect(200)).body as Round;
	const [first, second] = await Promise.all([start(), start()]);
	expect(second.id).toBe(first.id);
	expect(await db.round.count({ where: { status: 'active' } })).toBe(1);
	const target = await db.target.findFirstOrThrow({
		where: { levelId: 'beach' },
	});
	await db.find.create({ data: { roundId: first.id, targetId: target.id } });
	time += 61000;
	const path = '/api/rounds/' + first.id;
	const restored = (
		await browser.get(path).expect('Cache-Control', 'no-store').expect(200)
	).body as Round;
	expect(restored.elapsedMs).toBe(61000);
	expect(restored.finds).toEqual([
		{ anchor: { x: target.anchorX, y: target.anchorY }, targetId: target.id },
	]);
	expect(await start()).toEqual(restored);
	const foreign = await other.get(path);
	expect(foreign.status).toBe(404);
	await other.post(path + '/restart').expect(404);
});

it('restarts atomically and rejects stale restarts', async () => {
	let time = 0;
	const browser = request.agent(createApp(() => new Date(time)));
	await browser.get('/api/levels').expect(200);
	const first = (await browser.post(startPath).expect(200)).body as Round;
	const path = '/api/rounds/' + first.id;
	time = 500;
	const results = await Promise.all([
		browser.post(path + '/restart'),
		browser.post(path + '/restart'),
	]);
	const [success, staleRestart] = results.sort((a, b) => a.status - b.status);
	expect(success.status).toBe(200);
	const replacement = success.body as Round;
	expect(replacement.id).not.toBe(first.id);
	expect(staleRestart.status).toBe(409);
	expect(replacement).toMatchObject({
		elapsedMs: 0,
		finds: [],
		status: 'active',
	});
	time = 900;
	await browser
		.get(path)
		.expect(200)
		.expect(({ body }) => {
			expect(body).toMatchObject({ elapsedMs: 500, status: 'abandoned' });
		});
	expect(await db.round.count()).toBe(2);
});

it('requires a cookie and rejects unknown levels and rounds', async () => {
	const browser = request.agent(createApp());
	await browser.post(startPath).expect(401);
	await browser.get('/api/rounds/missing').expect(401);
	await browser.get('/api/levels').expect(200);
	await browser.post('/api/levels/missing/rounds').expect(404);
	await browser.get('/api/rounds/missing').expect(404);
	await browser.post('/api/rounds/missing/restart').expect(404);
});
