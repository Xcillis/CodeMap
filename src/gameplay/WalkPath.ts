import type { MapPoint } from './VillagePlaces';

/** Four-direction A*: uses the same blocked predicate as the player's physics footprint. */
export function findWalkPath(from: MapPoint, to: MapPoint, blocked: (point: MapPoint) => boolean, size: { width: number; height: number }): MapPoint[] | undefined {
  const step = 20; const columns = Math.ceil(size.width / step); const rows = Math.ceil(size.height / step);
  const key = (point: MapPoint) => Math.round(point.y / step) * columns + Math.round(point.x / step);
  const point = (id: number): MapPoint => ({ x: id % columns * step, y: Math.floor(id / columns) * step });
  const clearSegment = (a: MapPoint, b: MapPoint) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 5));
    for (let i = 0; i <= n; i++) if (blocked({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n })) return false;
    return true;
  };
  if (blocked(from) || blocked(to)) return;
  const snap = (value: MapPoint) => {
    const center = point(key(value));
    for (const delta of [[0, 0], [step, 0], [-step, 0], [0, step], [0, -step]]) {
      const candidate = { x: center.x + delta[0], y: center.y + delta[1] };
      if (!blocked(candidate) && clearSegment(value, candidate)) return candidate;
    }
  };
  const start = snap(from); const end = snap(to); if (!start || !end) return;
  const startId = key(start); const endId = key(end); const open = new Set([startId]);
  const previous = new Map<number, number>(); const costs = new Map([[startId, 0]]); const closed = new Set<number>();
  const heuristic = (id: number) => { const p = point(id); return Math.abs(p.x - end.x) + Math.abs(p.y - end.y); };
  while (open.size && closed.size < columns * rows) {
    let current = startId; let score = Infinity;
    for (const id of open) { const value = costs.get(id)! + heuristic(id); if (value < score) { score = value; current = id; } }
    if (current === endId) {
      const path: MapPoint[] = [point(current)]; while (previous.has(current)) { current = previous.get(current)!; path.unshift(point(current)); }
      return [...path, to];
    }
    open.delete(current); closed.add(current); const origin = point(current);
    for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const next = { x: origin.x + dx, y: origin.y + dy }; const id = key(next);
      if (closed.has(id) || next.x < step || next.y < step || next.x >= size.width - step || next.y >= size.height - step || blocked(next) || !clearSegment(origin, next)) continue;
      const cost = costs.get(current)! + step;
      if (cost >= (costs.get(id) ?? Infinity)) continue;
      costs.set(id, cost); previous.set(id, current); open.add(id);
    }
  }
}
