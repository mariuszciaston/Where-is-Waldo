import express, { type ErrorRequestHandler, type Express } from 'express';

import { levels } from './features/levels/routes.js';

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

export function createApp(_now?: () => Date): Express {
	const app = express();
	app.use(express.json());
	app.use('/api/levels', levels);
	app.use((_req, res) => {
		res.status(404).json({ error: 'Not found' });
	});
	app.use(handleError);
	return app;
}
