import request from 'supertest';
import { expect, it } from 'vitest';

import type { Reply, Round } from '../src/contracts.js';

import { seedScenes } from '../prisma/scenes.js';
import { createApp } from '../src/app.js';
import { db, resetTestDb } from './database.js';

const first = { targetId: 'a', x: 0.1, y: 0.2 };
const second = { targetId: 'b', x: 0.9, y: 1 };

async function fixture(ids: string[]) {
	await resetTestDb();
	for (const [id, names] of [
		['scene', ids],
		['other', ['foreign']],
	] as const) {
		await db.level.create({
			data: {
				height: 100,
				id,
				image: '/fixture.jpg',
				name: id,
				targets: {
					create: names.map((name) => ({
						anchorX: 0.2,
						anchorY: 0.3,
						id: name,
						maxX: 0.3,
						maxY: 0.4,
						minX: 0.1,
						minY: 0.2,
						name,
						...(name === 'b'
							? {
									anchorX: 0.8,
									anchorY: 0.9,
									maxX: 0.9,
									maxY: 1,
									minX: 0.7,
									minY: 0.8,
								}
							: {}),
					})),
				},
				width: 100,
			},
		});
	}
	let time = 0;
	const app = createApp(() => new Date(time));
	const browser = request.agent(app);
	await browser.get('/api/levels').expect(200);
	const round = (await browser.post('/api/levels/scene/rounds').expect(200))
		.body as Round;
	const path = '/api/rounds/' + round.id;
	return {
		advance: (ms: number) => {
			time += ms;
		},
		app,
		browser,
		path,
		restore: async () => (await browser.get(path).expect(200)).body as Round,
		submit: (body: object | string) =>
			browser
				.post(path + '/guesses')
				.type('json')
				.send(body),
	};
}

it.each([
	['beach', 1644, 689, 571, 665, 571],
	['space-station', 1685, 1997, 966, 1763, 747],
] as const)(
	'recognizes the wizard by his blue hat in %s',
	async (level, height, hatX, hatY, missX, missY) => {
		await resetTestDb();
		await seedScenes(db);
		const browser = request.agent(createApp());
		await browser.get('/api/levels').expect(200);
		const start = await browser.post(`/api/levels/${level}/rounds`).expect(200);
		const guess = async (x: number, y: number) => {
			const response = await browser
				.post(`/api/rounds/${(start.body as Round).id}/guesses`)
				.send({
					targetId: `${level}-wizard-whitebeard`,
					x: x / 2560,
					y: y / height,
				})
				.expect(200);
			return (response.body as Reply).hit;
		};
		expect(await guess(missX, missY)).toBe(false);
		expect(await guess(hatX, hatY)).toBe(true);
	},
);

it('counts inclusive corner hits once and serializes concurrent final attempts', async () => {
	const { advance, restore, submit } = await fixture(['a', 'b']);
	const send = async (body: typeof first) =>
		(await submit(body).expect('Cache-Control', 'no-store').expect(200))
			.body as Reply;
	const corner = await send(first);
	expect(corner.hit).toBe(true);
	expect(corner.round.finds).toEqual([
		{ anchor: { x: 0.2, y: 0.3 }, targetId: 'a' },
	]);
	const duplicate = await send(first);
	expect(duplicate.round.finds).toHaveLength(1);
	const miss = await send({ ...first, targetId: 'b' });
	expect(miss.hit).toBe(false);
	advance(7500);
	const finalStatuses = (
		await Promise.all([submit(second), submit(second)])
	).map((r) => r.status);
	expect(finalStatuses.sort()).toEqual([200, 409]);
	advance(1000);
	const restored = await restore();
	expect(restored).toMatchObject({ elapsedMs: 7500, status: 'finished' });
	expect(restored.finds).toHaveLength(2);
});

it('freezes time on the first hit for a one-target scene', async () => {
	const { advance, restore, submit } = await fixture(['a']);
	advance(900);
	await submit(first).expect(200);
	advance(60000);
	expect(await restore()).toMatchObject({ elapsedMs: 900, status: 'finished' });
});

it('rejects invalid coordinates, extra fields and foreign targets without progress', async () => {
	const { restore, submit } = await fixture(['a']);
	for (const body of [
		{ ...first, x: -0.01 },
		{ ...first, y: 1.01 },
		{ ...first, x: null },
		{ ...first, x: '0.1' },
		'null',
		'{"targetId":"a","x":1e400,"y":0.2}',
		{},
		{ ...first, elapsedMs: 1 },
		{ ...first, targetId: 'foreign' },
	])
		await submit(body).expect(400);
	expect((await restore()).finds).toEqual([]);
});

it('rejects guesses on another browser’s round or an abandoned round', async () => {
	const { app, browser, path, submit } = await fixture(['a']);
	const other = request.agent(app);
	await other.get('/api/levels').expect(200);
	await other
		.post(path + '/guesses')
		.send(first)
		.expect(404);
	await browser.post(path + '/restart').expect(200);
	await submit(first).expect(409);
});

it('accepts zero coordinates as a valid miss', async () => {
	const { submit } = await fixture(['a']);
	const response = await submit({ targetId: 'a', x: 0, y: 0 }).expect(200);
	expect(response.body).toMatchObject({ hit: false, round: { finds: [] } });
});

it('never publishes a negative time after a clock rollback', async () => {
	const { advance, browser, path, submit } = await fixture(['a']);
	advance(-1000);
	await submit(first).expect(200);
	const response = await browser
		.post(path + '/score')
		.send({ name: 'Ada' })
		.expect(200);
	expect(response.body).toMatchObject({ elapsedMs: 0 });
});
