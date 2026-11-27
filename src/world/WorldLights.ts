import type { RegionId } from '../gameplay/WorldRegions';
import type { MapPoint } from '../gameplay/VillagePlaces';
import type { VillageJobSession } from '../gameplay/VillageJobSession';
import { LANTERNS, type VillageProgress } from '../gameplay/VillageJobs';
import { villageLights, type WorldLight } from './VillageLighting';

export function regionLights(region: RegionId, player: MapPoint, progress: VillageProgress, session?: VillageJobSession): WorldLight[] {
  if (region === 'village') return villageLights(session?.id === 'v04-lanterns' ? session.lit : LANTERNS.map(() => progress.nightLights), player);
  const hero = { ...player, radius: 150, strength: .7, warm: false };
  if (region === 'valley') return [hero,
    { x: 1040, y: 230, radius: 155, strength: .85, warm: true },
    { x: 964, y: 315, radius: 100, strength: .7, warm: true },
    { x: 1116, y: 315, radius: 100, strength: .7, warm: true },
  ];
  return [hero];
}
