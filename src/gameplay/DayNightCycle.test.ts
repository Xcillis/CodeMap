// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { DAY_CYCLE_MS, DAY_DURATION_MS, NIGHT_DURATION_MS, TWILIGHT_MS, daylightAt, DayNightCycle } from './DayNightCycle';
import { loadProgress, saveProgress } from './LocalProgress';

describe('Gemeinsamer Tag-/Nachtzyklus', () => {
  it('hat sechs Minuten Tag und zwei Minuten Nacht, einschließlich sanfter Übergänge', () => {
    expect(NIGHT_DURATION_MS * 3).toBe(DAY_DURATION_MS);
    let night = 0;
    for (let t = 0; t < DAY_CYCLE_MS; t += 1000) if (daylightAt(t).night) night++;
    expect(night).toBe(120); expect(daylightAt(0).darkness).toBe(0);
    expect(daylightAt(DAY_DURATION_MS).darkness).toBe(.72);
    expect(daylightAt(DAY_CYCLE_MS).darkness).toBe(0);
    expect(daylightAt(DAY_DURATION_MS - TWILIGHT_MS / 2).darkness).toBeCloseTo(.36);
    expect(daylightAt(DAY_CYCLE_MS - TWILIGHT_MS / 2).darkness).toBeCloseTo(.36);
    for (const boundary of [DAY_DURATION_MS - TWILIGHT_MS, DAY_DURATION_MS, DAY_CYCLE_MS - TWILIGHT_MS, DAY_CYCLE_MS]) {
      expect(Math.abs(daylightAt(boundary - 1).darkness - daylightAt(boundary + 1).darkness)).toBeLessThan(.001);
    }
  });
  it('setzt sich beim Gebietswechsel oder Laden fort und holt keine Offline-Zeit nach', () => {
    localStorage.clear(); const clock = new DayNightCycle(DAY_DURATION_MS + 30000);
    clock.advance(500); saveProgress({ worldTimeMs: clock.timeMs });
    const nextMap = new DayNightCycle(loadProgress().worldTimeMs);
    expect(nextMap.timeMs).toBe(clock.timeMs); expect(nextMap.advance(16).night).toBe(true);
    const before = nextMap.timeMs; nextMap.advance(1000000); expect(nextMap.timeMs - before).toBe(1000);
    nextMap.advance(-100); nextMap.advance(NaN); expect(nextMap.timeMs - before).toBe(1000);
    expect(new DayNightCycle(Infinity).timeMs).toBe(0);
    localStorage.clear(); expect(loadProgress().worldTimeMs).toBe(0);
  });
});
