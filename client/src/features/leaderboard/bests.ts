export function best(id: string): null | number {
  try {
    const raw = localStorage.getItem(key(id));
    if (raw === null) return null;
    const ms: unknown = JSON.parse(raw);
    return typeof ms === "number" && Number.isFinite(ms) && ms >= 0 ? ms : null;
  } catch {
    return null;
  }
}
export function recordBest(id: string, ms: number): boolean {
  if (!Number.isFinite(ms) || ms < 0 || ms >= (best(id) ?? Infinity))
    return false;
  try {
    localStorage.setItem(key(id), String(ms));
    return true;
  } catch {
    return false;
  }
}
function key(id: string) {
  return `waldo:best:${id}`;
}
