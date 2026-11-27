import { describe, expect, it } from 'vitest';
import { illuminationAt, villageLights } from './VillageLighting';
import { LANTERNS } from '../gameplay/VillageJobs';

describe('Spielwelt-Lichtfeld', () => {
  it('erhöht die Helligkeit genau an einer neu entzündeten Laterne, ohne sämtliche Straßen zu erhellen', () => {
    const point = { x: LANTERNS[0].x + 12, y: LANTERNS[0].y - 68 }; const far = { x: 3150, y: 1950 }; const hero = { x: 300, y: 300 };
    const off = villageLights([false, false, false, false, false], hero); const on = villageLights([true, false, false, false, false], hero);
    expect(illuminationAt(point, on)).toBeGreaterThan(illuminationAt(point, off) + .5);
    expect(illuminationAt(far, on)).toBe(illuminationAt(far, off)); expect(on.length).toBe(off.length + 1);
  });
});
