import { Router } from 'express';

import type { Guess } from '../../contracts.js';

import { owner } from '../../middleware/owner.js';
import { guess } from './guesses.js';
import { rounds } from './rounds.js';

export function games(now: () => Date): Router {
	const router = Router();
	const service = rounds(now);

	router.post('/levels/:id/rounds', owner, async (req, res) => {
		res.json(
			await service.start(
				res.locals.ownerId as string,
				req.params.id as string,
			),
		);
	});
	router.get('/rounds/:id', owner, async (req, res) => {
		res.json(
			await service.restore(
				res.locals.ownerId as string,
				req.params.id as string,
			),
		);
	});
	router.post('/rounds/:id/restart', owner, async (req, res) => {
		res.json(
			await service.restart(
				res.locals.ownerId as string,
				req.params.id as string,
			),
		);
	});
	router.post('/rounds/:id/guesses', owner, async (req, res) => {
		res.json(
			await guess(
				res.locals.ownerId as string,
				req.params.id as string,
				req.body as Guess,
				now,
			),
		);
	});
	return router;
}
