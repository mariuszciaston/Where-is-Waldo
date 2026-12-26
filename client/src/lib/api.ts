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
  status: "abandoned" | "active" | "finished";
}

export interface Score {
  elapsedMs: number;
  name: string;
}

export interface Target {
  id: string;
  name: string;
}

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (typeof init?.body === "string" && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  const response = await fetch(`/api${path}`, { ...init, headers });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(response.status, body?.error ?? response.statusText);
  }
  return response.json();
}

export function formatTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const time = `${pad(minutes % 60)}:${pad(seconds % 60)}`;
  return hours > 0 ? `${pad(hours)}:${time}` : time;
}

async function fetchLevels(): Promise<Level[]> {
  const read = () => api<Level[]>("/levels");
  let acquired = false;
  try {
    if (navigator.locks)
      return await navigator.locks.request("waldo-catalog", () => {
        acquired = true;
        return read();
      });
  } catch (error) {
    if (acquired) throw error;
  }
  return read();
}

let pending: Promise<Level[]> | undefined;
export function loadLevels(): Promise<Level[]> {
  // The first response sets the shared browser cookie. Let other tabs see
  // it before fetching, and only reuse requests while they are pending.
  if (!pending) {
    pending = fetchLevels().finally(() => {
      pending = undefined;
    });
  }
  return pending;
}
