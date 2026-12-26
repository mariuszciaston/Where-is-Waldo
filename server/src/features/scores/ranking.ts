import type { Score } from '../../contracts.js';

import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../../lib/prisma.js';

const ranking = Prisma.sql`ORDER BY r."finishedAt" - r."startedAt", r."finishedAt", r.id LIMIT 10`;

export async function publish(
	ownerId: string,
	id: string,
	name: string,
): Promise<Score> {
	return prisma.$transaction(async (tx) => {
		// Wait for earlier publications before reading the score or the cutoff.
		await tx.$queryRaw`
			SELECT l.id FROM "Level" l JOIN "Round" r ON r."levelId" = l.id
			WHERE r.id = ${id} AND r."ownerId" = ${ownerId}
			FOR UPDATE OF l`;
		const round = await tx.round.findFirst({
			include: { score: true },
			where: { id, ownerId },
		});
		if (!round) throw Object.assign(new Error('Not found'), { status: 404 });
		if (round.status !== 'finished' || !round.finishedAt)
			throw Object.assign(new Error('Unfinished round'), { status: 409 });
		const elapsedMs = round.finishedAt.getTime() - round.startedAt.getTime();
		if (round.score) return { elapsedMs, name: round.score.name };
		if (!(await qualifies(id, tx)))
			throw Object.assign(new Error('Score displaced'), { status: 409 });
		await tx.score.create({ data: { name, roundId: id } });
		return { elapsedMs, name };
	});
}

export async function qualifies(
	id: string,
	db: Prisma.TransactionClient = prisma,
): Promise<boolean> {
	// Include only this pending entry alongside the published times.
	const rows = await db.$queryRaw<{ id: string; published: boolean }[]>`
		SELECT r.id, s."roundId" IS NOT NULL AS published
		FROM "Round" r LEFT JOIN "Score" s ON s."roundId" = r.id
		WHERE r."levelId" = (SELECT "levelId" FROM "Round" WHERE id = ${id})
		AND r.status = 'finished' AND (s."roundId" IS NOT NULL OR r.id = ${id})
		${ranking}`;
	return rows.some((row) => row.id === id && !row.published);
}

export async function top(levelId: string): Promise<Score[]> {
	const rows = await prisma.$queryRaw<Score[]>`
		SELECT s.name, (EXTRACT(EPOCH FROM r."finishedAt" - r."startedAt") * 1000)::float8 AS "elapsedMs"
		FROM "Round" r JOIN "Score" s ON s."roundId" = r.id
		WHERE r."levelId" = ${levelId} AND r.status = 'finished'
		${ranking}`;
	return rows.map(({ elapsedMs, name }) => ({ elapsedMs, name }));
}
