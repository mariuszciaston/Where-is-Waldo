import express, { type ErrorRequestHandler, type Express } from 'express';

import { games } from './features/games/routes.js';
import { levels } from './features/levels/routes.js';
import { scores } from './features/scores/routes.js';

const handleError: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
	const status =
		err instanceof Error &&
		'status' in err &&
		typeof err.status === 'number' &&
		err.status >= 400 &&
		err.status < 500
			? err.status
			: 500;
	res.status(status).json({
		error: status === 500 ? 'Internal server error' : 'Invalid request',
	});
};

export function createApp(now: () => Date = () => new Date()): Express {
	const app = express();
	app.use(express.json());
	app.use('/api/levels', levels);
	app.use('/api', games(now));
	app.use('/api', scores);
	app.use((_req, res) => {
		res.status(404).json({ error: 'Not found' });
	});
	app.use(handleError);
	return app;
}
