import { Router } from 'express';

import type { Level } from '../../contracts.js';

import { prisma } from '../../../lib/prisma.js';
import { owner } from '../../middleware/owner.js';

export const levels: Router = Router();
levels.get('/', owner, async (_req, res) => {
	const ownerId = res.locals.ownerId as string;
	const rows = await prisma.level.findMany({
		orderBy: { name: 'asc' },
		select: {
			height: true,
			id: true,
			image: true,
			name: true,
			rounds: { select: { id: true }, where: { ownerId, status: 'active' } },
			targets: { orderBy: { name: 'asc' }, select: { id: true, name: true } },
			width: true,
		},
	});
	const catalog: Level[] = rows.map(({ rounds, ...level }) => ({
		...level,
		activeRoundId: rounds[0]?.id ?? null,
	}));
	res.json(catalog);
});
