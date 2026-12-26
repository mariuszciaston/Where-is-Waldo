import type { Prisma } from '../../../generated/prisma/client.js';
import type { Round } from '../../contracts.js';

import { prisma } from '../../../lib/prisma.js';
import { qualifies } from '../scores/ranking.js';

export function rounds(now: () => Date) {
	async function restore(
		ownerId: string,
		id: string,
		db: Prisma.TransactionClient = prisma,
	): Promise<Round> {
		const row = await db.round.findFirst({
			include: {
				finds: {
					include: { target: { select: { anchorX: true, anchorY: true } } },
					orderBy: { targetId: 'asc' },
				},
				score: { select: { roundId: true } },
			},
			where: { id, ownerId },
		});
		if (!row) notFound();
		return {
			elapsedMs: Math.max(
				0,
				(row.finishedAt ?? now()).getTime() - row.startedAt.getTime(),
			),
			eligible:
				row.status === 'finished' && !row.score && (await qualifies(id, db)),
			finds: row.finds.map(({ target, targetId }) => ({
				anchor: { x: target.anchorX, y: target.anchorY },
				targetId,
			})),
			id: row.id,
			levelId: row.levelId,
			published: row.score !== null,
			status: row.status,
		};
	}

	async function start(ownerId: string, levelId: string): Promise<Round> {
		const level = await prisma.level.findUnique({
			select: { id: true },
			where: { id: levelId },
		});
		if (!level) notFound();
		// The partial unique index makes concurrent starts share the winning insert.
		await prisma.round.createMany({
			data: [{ levelId, ownerId, startedAt: now() }],
			skipDuplicates: true,
		});
		const active = await prisma.round.findFirst({
			select: { id: true },
			where: { levelId, ownerId, status: 'active' },
		});
		if (!active) throw Object.assign(new Error('Round ended'), { status: 409 });
		return restore(ownerId, active.id);
	}

	async function restart(ownerId: string, id: string): Promise<Round> {
		const replacement = await prisma.$transaction(async (tx) => {
			// UPDATE locks the row and rechecks status after any competing writer.
			const [previous] = await tx.round.updateManyAndReturn({
				data: { finishedAt: now(), status: 'abandoned' },
				select: { levelId: true },
				where: { id, ownerId, status: 'active' },
			});
			if (!previous) {
				if (!(await tx.round.count({ where: { id, ownerId } }))) notFound();
				throw Object.assign(new Error('Round ended'), { status: 409 });
			}
			return tx.round.create({
				data: { levelId: previous.levelId, ownerId, startedAt: now() },
				select: { id: true },
			});
		});
		return restore(ownerId, replacement.id);
	}

	return { restart, restore, start };
}

function notFound(): never {
	throw Object.assign(new Error('Not found'), { status: 404 });
}
