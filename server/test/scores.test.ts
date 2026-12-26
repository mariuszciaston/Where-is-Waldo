import request from 'supertest';
import { beforeEach, expect, it } from 'vitest';

import type { Round, Score } from '../src/contracts.js';

import { createApp } from '../src/app.js';
import { db, resetTestDb } from './database.js';

const ownerId = 'a'.repeat(64);
const app = createApp(() => new Date(5000));
const path = (id: string) => '/api/rounds/' + id;
const save = (id: string, body: object, owner = ownerId) =>
	request(app)
		.post(path(id) + '/score')
		.set('Cookie', 'owner=' + owner)
		.send(body);
const restore = async (id: string) =>
	(
		await request(app)
			.get(path(id))
			.set('Cookie', 'owner=' + ownerId)
			.expect(200)
	).body as Round;
const scores = async () =>
	(await request(app).get('/api/levels/scene/scores').expect(200))
		.body as Score[];

beforeEach(async () => {
	await resetTestDb();
	for (const id of ['scene', 'other'])
		await db.level.create({
			data: {
				height: 100,
				id,
				image: '/fixture.jpg',
				name: id,
				targets: {
					create: {
						anchorX: 0.5,
						anchorY: 0.5,
						id,
						maxX: 1,
						maxY: 1,
						minX: 0,
						minY: 0,
						name: id,
					},
				},
				width: 100,
			},
		});
});

async function finish(id: string, elapsedMs = 1010, end = 5000) {
	await db.round.create({
		data: {
			finishedAt: new Date(end),
			id,
			levelId: 'scene',
			ownerId,
			startedAt: new Date(end - elapsedMs),
			status: 'finished',
		},
	});
}

it('ranks eleven qualifying attempts by time, finish and ID and rechecks displaced runs', async () => {
	await finish('pending', 3000);
	expect((await restore('pending')).eligible).toBe(true);
	for (let n = 8; n >= 1; n--) {
		await finish('run' + n, 1100 + n);
		await save('run' + n, { name: 'Sam' }).expect(200);
	}
	await finish('a', 1010, 6000);
	await finish('z');
	await finish('b');
	await save('a', { name: 'Late' }).expect(200);
	await save('z', { name: 'Zoe' }).expect(200);
	const saved = await save('b', { name: ' Ada ' }).expect(200);
	const board = await scores();
	expect(board).toHaveLength(10);
	expect(board[0]).toEqual({ elapsedMs: 1010, name: 'Ada' });
	expect(board.slice(1, 3).map((score) => score.name)).toEqual(['Zoe', 'Late']);
	expect(board[9]).toEqual({ elapsedMs: 1107, name: 'Sam' });
	const retry = await save('b', { name: 'Changed' }).expect(200);
	expect(retry.body).toEqual(saved.body);
	await save('run8', { name: 'Changed' }).expect(200, {
		elapsedMs: 1108,
		name: 'Sam',
	});
	expect((await restore('pending')).eligible).toBe(false);
	const displaced = await save('pending', { name: 'Sam' });
	expect(displaced.status).toBe(409);
	const otherLevel = await request(app)
		.get('/api/levels/other/scores')
		.expect(200);
	expect(otherLevel.body).toEqual([]);
});

it('reports eligibility on the final hit and serializes simultaneous retries', async () => {
	await db.round.create({
		data: { id: 'game', levelId: 'scene', ownerId, startedAt: new Date(1000) },
	});
	await save('game', { name: 'A' }).expect(409);
	const reply = await request(app)
		.post(path('game') + '/guesses')
		.set('Cookie', 'owner=' + ownerId)
		.send({ targetId: 'scene', x: 0.5, y: 0.5 })
		.expect(200);
	expect(reply.body).toMatchObject({
		round: { elapsedMs: 4000, eligible: true, published: false },
	});
	await save('game', { name: 'A' }, 'b'.repeat(64)).expect(404);
	const [first, retry] = await Promise.all(
		['A', 'B'].map((name) =>
			save('game', { name }).expect('Cache-Control', 'no-store').expect(200),
		),
	);
	expect(first.body).toEqual(retry.body);
	expect(await scores()).toEqual([first.body]);
	expect(await restore('game')).toMatchObject({
		eligible: false,
		published: true,
	});
});

it('allows only a trimmed name of 1–24 Unicode code points without controls', async () => {
	await finish('valid');
	for (const body of [
		{},
		{ name: 2 },
		{ name: '  ' },
		{ name: 'A\n' },
		{ name: 'a\u0080b' },
		{ name: '😀'.repeat(25) },
		{ elapsedMs: 1, name: 'A' },
	])
		await save('valid', body).expect(400);
	const name = '😀'.repeat(24);
	await save('valid', { name: ' ' + name + ' ' }).expect(200, {
		elapsedMs: 1010,
		name,
	});
});
