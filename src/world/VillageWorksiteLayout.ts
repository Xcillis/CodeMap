import { JOB_STATIONS, type VillageProgress } from '../gameplay/VillageJobs';
import type { VillageJobSession } from '../gameplay/VillageJobSession';
import type { Obstacle } from './ValleyLayout';

/** Authored ground anchors, shared by drawing, physics and pathfinding. */
export const WORKSITE_STORAGE = [
  { frame: 'flour', label: 'Mehllager', x: JOB_STATIONS.lager.x, y: JOB_STATIONS.lager.y - 28, height: 48, footWidth: 30, footDepth: 18 },
  { frame: 'apples', label: 'Obstlager', x: JOB_STATIONS.obstlager.x, y: JOB_STATIONS.obstlager.y - 28, height: 48, footWidth: 46, footDepth: 22 },
  { frame: 'books', label: 'Bücherlager', x: JOB_STATIONS.warenlager.x, y: JOB_STATIONS.warenlager.y - 28, height: 48, footWidth: 44, footDepth: 22 },
] as const;
export const DELIVERED_SACKS = [600, 635].map((x) => ({ frame: 'flour' as const, x, y: 1320, height: 34, footWidth: 24, footDepth: 14 }));
export const JOB_GARDEN = { x: 1810, y: 1215, width: 145, height: 70 } as const;
export const LANTERN_HEIGHT = 110;
export const LANTERN_WIDTH = 58;
export const propFootprint = (prop: { x: number; y: number; footWidth: number; footDepth: number }): Obstacle => ({ x: prop.x, y: prop.y - prop.footDepth / 2, width: prop.footWidth, height: prop.footDepth });
export const personFootprint = (person: { x: number; y: number }): Obstacle => ({ x: person.x, y: person.y + 8, width: 26, height: 18 });
export function deliveredFlourCount(progress: VillageProgress, session?: Pick<VillageJobSession, 'id' | 'delivered'>): number {
  return session?.id === 'v01-baker' ? session.delivered : progress.completed.includes('v01-baker') ? DELIVERED_SACKS.length : 0;
}
export function deliveryObstacles(count: number): Obstacle[] {
  return DELIVERED_SACKS.slice(0, Math.max(0, Math.floor(count))).map(propFootprint);
}
