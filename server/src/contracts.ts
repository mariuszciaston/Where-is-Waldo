export interface Guess extends Point {
	targetId: string;
}

export interface Level {
	activeRoundId: null | string;
	height: number;
	id: string;
	image: string;
	name: string;
	targets: Target[];
	width: number;
}

export interface Point {
	x: number;
	y: number;
}

export interface Reply {
	hit: boolean;
	round: Round;
}

export interface Round {
	elapsedMs: number;
	eligible: boolean;
	finds: { anchor: Point; targetId: string }[];
	id: string;
	levelId: string;
	published: boolean;
	status: 'abandoned' | 'active' | 'finished';
}

export interface Score {
	elapsedMs: number;
	name: string;
}

export interface Target {
	id: string;
	name: string;
}
