import type { Guess, Reply } from '../../contracts.js';

import { prisma } from '../../../lib/prisma.js';
import { rounds } from './rounds.js';

export async function guess(
	ownerId: string,
	id: string,
	input: Guess,
	now: () => Date,
): Promise<Reply> {
	if (
		!input ||
		typeof input !== 'object' ||
		Object.keys(input).length !== 3 ||
		typeof input.targetId !== 'string' ||
		input.targetId.includes('\0') ||
		!validCoordinate(input.x) ||
		!validCoordinate(input.y)
	)
		invalid();
	const { targetId, x, y } = input;
	return prisma.$transaction(async (tx) => {
		const [round] = await tx.$queryRaw<
			{ levelId: string; startedAt: Date; status: string }[]
		>`
			SELECT "levelId", status, "startedAt" FROM "Round"
			WHERE id = ${id} AND "ownerId" = ${ownerId}
			FOR UPDATE`;
		if (!round) throw Object.assign(new Error('Not found'), { status: 404 });
		if (round.status !== 'active')
			throw Object.assign(new Error('Round ended'), { status: 409 });
		const { levelId } = round;
		const target = await tx.target.findUnique({
			where: { id: targetId, levelId },
		});
		if (!target) invalid();
		const hit =
			x >= target.minX &&
			x <= target.maxX &&
			y >= target.minY &&
			y <= target.maxY;
		if (hit) {
			const inserted = await tx.find.createMany({
				data: [{ roundId: id, targetId }],
				skipDuplicates: true,
			});
			if (inserted.count) {
				const found = await tx.find.count({ where: { roundId: id } });
				const total = await tx.target.count({ where: { levelId } });
				if (found === total)
					await tx.round.update({
						data: {
							finishedAt: new Date(
								Math.max(now().getTime(), round.startedAt.getTime()),
							),
							status: 'finished',
						},
						where: { id },
					});
			}
		}
		return { hit, round: await rounds(now).restore(ownerId, id, tx) };
	});
}

function invalid(): never {
	throw Object.assign(new Error('Invalid guess'), { status: 400 });
}

function validCoordinate(value: number): boolean {
	return Number.isFinite(value) && value >= 0 && value <= 1;
}
