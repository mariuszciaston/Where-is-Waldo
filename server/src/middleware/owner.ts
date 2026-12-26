import type { RequestHandler } from 'express';

import { randomBytes } from 'node:crypto';

export const owner: RequestHandler = (req, res, next) => {
	res.set('Cache-Control', 'no-store');
	let id = req.headers.cookie?.match(
		/(?:^|;\s*)owner=([a-f0-9]{64})(?:;|$)/,
	)?.[1];
	if (!id) {
		if (
			req.method !== 'GET' ||
			!/^\/api\/levels\/?$/.test(req.baseUrl + req.path)
		) {
			res.status(401).json({ error: 'Enable cookies to play' });
			return;
		}
		id = randomBytes(32).toString('hex');
		res.cookie('owner', id, {
			httpOnly: true,
			maxAge: 365 * 24 * 60 * 60 * 1000,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
		});
	}
	res.locals.ownerId = id;
	next();
};
