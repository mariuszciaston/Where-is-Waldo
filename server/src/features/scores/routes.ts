import { Router } from 'express';

import { owner } from '../../middleware/owner.js';
import { publish, top } from './ranking.js';

export const scores: Router = Router();

scores.get('/levels/:id/scores', async (req, res) => {
	res.json(await top(req.params.id));
});

scores.post('/rounds/:id/score', owner, async (req, res) => {
	const body = req.body as undefined | { name?: unknown };
	if (
		!body ||
		Object.keys(body).length !== 1 ||
		typeof body.name !== 'string' ||
		/[\p{Cc}\p{Cs}]/u.test(body.name)
	) {
		res.status(400).json({ error: 'Invalid name' });
		return;
	}
	const name = body.name.trim();
	if (!name || [...name].length > 24) {
		res.status(400).json({ error: 'Invalid name' });
		return;
	}
	res.json(
		await publish(res.locals.ownerId as string, req.params.id as string, name),
	);
});
