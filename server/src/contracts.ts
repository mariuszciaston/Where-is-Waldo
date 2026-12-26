export interface Level {
	activeRoundId: null | string;
	height: number;
	id: string;
	image: string;
	name: string;
	targets: Target[];
	width: number;
}
export interface Target {
	id: string;
	name: string;
}
