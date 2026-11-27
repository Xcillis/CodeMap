import { LANTERNS } from '../gameplay/VillageJobs';
import { VILLAGE_BUILDINGS, type MapPoint } from '../gameplay/VillagePlaces';

export interface WorldLight extends MapPoint { radius: number; strength: number; warm: boolean }
export function villageLights(lit: readonly boolean[], player: MapPoint): WorldLight[] {
  return [
    ...VILLAGE_BUILDINGS.map((house) => ({ x: house.x, y: house.y - 85, radius: 100, strength: .65, warm: true })),
    ...LANTERNS.flatMap((point, index) => lit[index] ? [{ x: point.x + 12, y: point.y - 68, radius: 185, strength: .95, warm: true }] : []),
    { ...player, radius: 150, strength: .7, warm: false },
  ];
}
/** Future darkness interactions can query this field without introducing a type/combat system. */
export function illuminationAt(point: MapPoint, lights: readonly WorldLight[]): number {
  return Math.min(1, lights.reduce((sum, light) => sum + Math.max(0, 1 - Math.hypot(point.x - light.x, point.y - light.y) / light.radius) * light.strength, 0));
}
