export function best(id: string): null | number {
  try {
    return readBest(id);
  } catch {
    return null;
  }
}
export function recordBest(id: string, ms: number): boolean {
  try {
    if (!Number.isFinite(ms) || ms < 0 || ms >= (readBest(id) ?? Infinity))
      return false;
    localStorage.setItem(key(id), String(ms));
    return true;
  } catch {
    return false;
  }
}
function key(id: string) {
  return `waldo:best:${id}`;
}
function readBest(id: string) {
  // A blocked read must prevent a write. Malformed data can be replaced.
  const raw = localStorage.getItem(key(id));
  if (raw === null) return null;
  try {
    const ms: unknown = JSON.parse(raw);
    return typeof ms === "number" && Number.isFinite(ms) && ms >= 0 ? ms : null;
  } catch {
    return null;
  }
}
