export const DAY_DURATION_MS = 6 * 60 * 1000;
export const NIGHT_DURATION_MS = 2 * 60 * 1000;
export const DAY_CYCLE_MS = DAY_DURATION_MS + NIGHT_DURATION_MS;
export const TWILIGHT_MS = 20000;
export type DayPhase = 'day' | 'dusk' | 'night' | 'dawn';
export interface Daylight { phase: DayPhase; darkness: number; remainingMs: number; night: boolean }
export function normalizeWorldTime(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value % DAY_CYCLE_MS : 0;
}
export function daylightAt(timeMs: number): Daylight {
  const time = normalizeWorldTime(timeMs); const night = time >= DAY_DURATION_MS;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const phase: DayPhase = time >= DAY_CYCLE_MS - TWILIGHT_MS ? 'dawn' : night ? 'night' : time >= DAY_DURATION_MS - TWILIGHT_MS ? 'dusk' : 'day';
  const darkness = phase === 'day' ? 0 : phase === 'night' ? .72 : phase === 'dusk'
    ? .72 * smooth((time - DAY_DURATION_MS + TWILIGHT_MS) / TWILIGHT_MS) : .72 * smooth((DAY_CYCLE_MS - time) / TWILIGHT_MS);
  return { phase, darkness, night, remainingMs: (night ? DAY_CYCLE_MS : DAY_DURATION_MS) - time };
}
/** Active game time, shared by every map; no offline catch-up after a hidden tab. */
export class DayNightCycle {
  timeMs: number;
  constructor(saved: unknown = 0) { this.timeMs = normalizeWorldTime(saved); }
  advance(delta: number): Daylight {
    if (Number.isFinite(delta) && delta > 0) this.timeMs = normalizeWorldTime(this.timeMs + Math.min(delta, 1000));
    return daylightAt(this.timeMs);
  }
}
