import type {
	Level,
	PrismaClient,
	Target,
} from '../generated/prisma/client.js';

export type SceneSeed = Level & { targets: Target[] };

type VisibleTarget = [
	name: string,
	left: number,
	top: number,
	right: number,
	bottom: number,
	x: number,
	y: number,
];

function scene(
	name: string,
	height: number,
	visible: VisibleTarget[],
): SceneSeed {
	const slug = name.replaceAll(' ', '-');
	const id = slug.toLowerCase();
	const width = 2560;
	const margin = 5;
	return {
		height,
		id,
		image: `/images/Wheres-Waldo-${slug}-Super-High-Resolution-scaled.jpg`,
		name,
		targets: visible.map(([name, left, top, right, bottom, x, y]) => ({
			anchorX: x / width,
			anchorY: y / height,
			id: `${id}-${name.toLowerCase().replaceAll(' ', '-')}`,
			levelId: id,
			maxX: (right + margin) / width,
			maxY: (bottom + margin) / height,
			minX: (left - margin) / width,
			minY: (top - margin) / height,
			name,
		})),
		width,
	};
}

export const scenes: SceneSeed[] = [
	scene('Beach', 1644, [
		['Waldo', 1561, 599, 1607, 679, 1582, 632],
		['Wenda', 1962, 654, 1989, 692, 1976, 675],
		['Odlaw', 267, 569, 285, 638, 275, 600],
		['Wizard Whitebeard', 677, 565, 714, 626, 694, 586],
	]),
	scene('Skiing', 1623, [
		['Waldo', 2146, 1151, 2227, 1249, 2187, 1193],
		['Wenda', 1240, 657, 1264, 722, 1253, 693],
		['Odlaw', 798, 1015, 829, 1048, 814, 1033],
		['Wizard Whitebeard', 154, 1202, 191, 1266, 177, 1233],
	]),
	scene('Space Station', 1685, [
		['Waldo', 1023, 1033, 1046, 1090, 1036, 1054],
		['Wenda', 743, 856, 767, 920, 755, 882],
		['Odlaw', 166, 1148, 197, 1195, 181, 1168],
		['Wizard Whitebeard', 1988, 957, 2014, 1018, 2001, 980],
	]),
];

export async function seedScenes(db: PrismaClient): Promise<void> {
	if (new Set(scenes.map((scene) => scene.id)).size !== scenes.length)
		throw new Error('Duplicate scene ID');
	scenes.forEach(validateScene);
	await db.$transaction(async (tx) => {
		for (const { targets, ...level } of scenes) {
			await tx.level.upsert({
				create: level,
				update: level,
				where: { id: level.id },
			});
			for (const target of targets)
				await tx.target.upsert({
					create: target,
					update: target,
					where: { id: target.id },
				});
		}
	});
}

export function validateScene(scene: SceneSeed): void {
	if (!scene.targets.length)
		throw new Error(`No verified targets for ${scene.id}`);
	const ids = new Set<string>();
	for (const target of scene.targets) {
		if (
			ids.has(target.id) ||
			target.levelId !== scene.id ||
			!target.id.startsWith(scene.id + '-')
		)
			throw new Error(`Invalid target ID ${target.id}`);
		ids.add(target.id);
		if (
			!validAxis(target.minX, target.maxX, target.anchorX) ||
			!validAxis(target.minY, target.maxY, target.anchorY)
		)
			throw new Error(`Invalid geometry for ${target.id}`);
	}
}

function validAxis(min: number, max: number, anchor: number) {
	return (
		[min, max, anchor].every(Number.isFinite) &&
		min >= 0 &&
		min < max &&
		max <= 1 &&
		min <= anchor &&
		anchor <= max
	);
}
