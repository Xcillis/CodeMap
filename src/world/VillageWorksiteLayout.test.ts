import { describe, expect, it } from 'vitest';
import { JOB_STATIONS, LANTERNS, lanternApproach, VILLAGE_JOBS } from '../gameplay/VillageJobs';
import { INTERIOR_IDS, INTERIORS, VILLAGE_RESIDENTS } from '../gameplay/VillagePlaces';
import { REGIONS, REGION_SIZES } from '../gameplay/WorldRegions';
import { villageBlocked, VILLAGE_OBSTACLES, VILLAGE_PATHS, roomObstacles } from './VillageLayout';
import { DELIVERED_SACKS, deliveredFlourCount, deliveryObstacles, JOB_GARDEN, LANTERN_HEIGHT, LANTERN_WIDTH, personFootprint, propFootprint, WORKSITE_STORAGE } from './VillageWorksiteLayout';
import { forestPathSurface } from './ForestPaths';
import { findWalkPath } from '../gameplay/WalkPath';

describe('Dorfobjekte und freie Arbeitsplätze', () => {
  it('gibt Lagern, Beet, Laternen und Personen bodennahe Hindernisse und hält alle Anlaufpunkte frei', () => {
    for (const prop of WORKSITE_STORAGE) expect(villageBlocked(propFootprint(prop), undefined, 0)).toBe(true);
    for (const job of VILLAGE_JOBS) expect(villageBlocked(personFootprint(job.point), undefined, 0)).toBe(true);
    expect(villageBlocked({ x: JOB_GARDEN.x + 30, y: JOB_GARDEN.y + 30 }, undefined, 0)).toBe(true);
    for (const point of LANTERNS) expect(villageBlocked({ x: point.x, y: point.y - 4 }, undefined, 0)).toBe(true);
    for (const point of [...Object.values(JOB_STATIONS), ...LANTERNS.map((_, index) => lanternApproach(index))]) {
      expect(villageBlocked(point, undefined, 18, 2), `Anlaufpunkt ${point.x},${point.y}`).toBe(false);
      expect(findWalkPath(REGIONS.village.arrival, point, (p) => villageBlocked(p, undefined, 18, 2), REGION_SIZES.village), `Weg zu ${point.x},${point.y}`).toBeDefined();
    }
    expect(VILLAGE_OBSTACLES.some((o) => o.height === JOB_GARDEN.height && o.width === JOB_GARDEN.width)).toBe(true);
  });
  it('lässt abgelegte Säcke genau entsprechend ihrer Sichtbarkeit blockieren', () => {
    const point = propFootprint(DELIVERED_SACKS[0]);
    expect(villageBlocked(point, undefined, 0, 0)).toBe(false);
    expect(villageBlocked(point, undefined, 0, 1)).toBe(true);
    expect(deliveryObstacles(0)).toHaveLength(0); expect(deliveryObstacles(1)).toHaveLength(1); expect(deliveryObstacles(2)).toHaveLength(2);
    const progress = { completed: ['v01-baker'] as const, nightLights: false };
    expect(deliveredFlourCount({ ...progress, completed: [...progress.completed] })).toBe(2);
    expect(deliveredFlourCount({ ...progress, completed: [...progress.completed] }, { id: 'v01-baker', delivered: 0 })).toBe(0);
  });
  it('hält auch Hausbewohner fest, ohne Tür oder Innenraumzugang zu versperren', () => {
    for (const id of INTERIOR_IDS) {
      const person = VILLAGE_RESIDENTS.find((p) => p.interior === id)!;
      expect(villageBlocked(personFootprint(person), id, 0)).toBe(true);
      expect(roomObstacles(id)).toContainEqual(personFootprint(person));
      expect(villageBlocked(INTERIORS[id].spawn, id)).toBe(false); expect(villageBlocked(INTERIORS[id].exit, id)).toBe(false);
    }
  });
  it('stellt das gesamte Laternenbild neben die tatsächlich gezeichneten Wege', () => {
    const roads = VILLAGE_PATHS.map((path, index) => forestPathSurface(path, 5100 + index));
    const inPolygon = (point: { x: number; y: number }, polygon: readonly { x: number; y: number }[]) => {
      let inside = false;
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const a = polygon[i]; const b = polygon[j];
        if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
      }
      return inside;
    };
    for (const lamp of LANTERNS) for (let y = lamp.y - LANTERN_HEIGHT; y <= lamp.y; y += 5) for (let x = lamp.x - LANTERN_WIDTH / 2 - 5; x <= lamp.x + LANTERN_WIDTH / 2 + 5; x += 5) {
      expect(roads.some((road) => inPolygon({ x, y }, road.edges[0])), `Laterne ${lamp.x},${lamp.y}: ${x},${y}`).toBe(false);
    }
  });
});
