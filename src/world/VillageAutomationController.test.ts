import { afterEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
vi.mock('../game/events', async () => { const { EventEmitter } = await import('node:events'); return { gameEvents: new EventEmitter() }; });
import { gameEvents } from '../game/events';
import { VillageAutomationController } from './VillageAutomationController';
import { villageBlocked } from './VillageLayout';
import { VILLAGE_JOB_IDS, getVillageJob, type VillageJobId, type VillageProgress } from '../gameplay/VillageJobs';
import { VILLAGE_SOLUTIONS } from '../test/villageSolutions';

afterEach(() => gameEvents.removeAllListeners());
function fixture(id: VillageJobId) {
  const progress: VillageProgress = { completed: VILLAGE_JOB_IDS.slice(0, VILLAGE_JOB_IDS.indexOf(id)), nightLights: false };
  let vx = 0; let vy = 0; const player = { x: 640, y: 1370, body: { setVelocity(x: number, y: number) { vx = x; vy = y; }, reset(x: number, y: number) { player.x = x; player.y = y; vx = 0; vy = 0; } } };
  const finish = vi.fn((job: VillageJobId) => { if (!progress.completed.includes(job)) progress.completed.push(job); progress.nightLights = progress.completed.includes('v04-lanterns'); return true; });
  const viewport = vi.fn();
  const scene = { cameras: { main: { setViewport: viewport } }, scale: { width: 1280, height: 800 } };
  const controller = new VillageAutomationController(scene as unknown as Phaser.Scene, player as unknown as Phaser.GameObjects.Arc, () => progress, finish);
  controller.open(id);
  const frame = () => {
    controller.update(16, false); const next = { x: player.x + vx * .016, y: player.y + vy * .016 };
    if (!villageBlocked(next, undefined, 18)) { player.x = next.x; player.y = next.y; }
  };
  const pump = (until: () => boolean) => { for (let i = 0; i < 30000 && !until(); i++) frame(); expect(until(), controller.session?.message).toBe(true); };
  return { controller, player, frame, pump, finish, viewport, progress };
}
describe('Sichtbare Dorfautomatisierung mit bestätigter Bewegung', () => {
  it.each(VILLAGE_JOB_IDS)('läuft %s mit derselben Kollisionsprüfung wie die Welt und bestätigt alle Situationen', (id) => {
    const f = fixture(id); const initial = { x: f.player.x, y: f.player.y };
    gameEvents.emit('village-command', 'run', VILLAGE_SOLUTIONS[id]);
    for (let trial = 0; trial < getVillageJob(id).trials; trial++) {
      if (trial) gameEvents.emit('village-command', 'next-trial', VILLAGE_SOLUTIONS[id]);
      f.pump(() => ['success', 'error', 'incomplete'].includes(f.controller.session!.status));
      expect(f.controller.session!.status, f.controller.session!.message).toBe('success');
    }
    expect(Math.hypot(f.player.x - initial.x, f.player.y - initial.y)).toBeGreaterThan(50);
    expect(f.finish).toHaveBeenCalledWith(id, getVillageJob(id).trials); expect(f.progress.completed).toContain(id);
    f.controller.destroy();
  });
  it('pausiert eine laufende Route, setzt sie fort und stoppt beziehungsweise resettiert ohne späte Aktionen', () => {
    const f = fixture('v01-baker'); const source = VILLAGE_SOLUTIONS['v01-baker'];
    gameEvents.emit('village-command', 'run', source); for (let i = 0; i < 50; i++) f.frame();
    gameEvents.emit('village-command', 'pause', source); const paused = { x: f.player.x, y: f.player.y };
    for (let i = 0; i < 100; i++) f.frame(); expect(f.player).toMatchObject(paused);
    gameEvents.emit('village-command', 'resume', source); for (let i = 0; i < 10; i++) f.frame();
    expect(f.player.x === paused.x && f.player.y === paused.y).toBe(false);
    gameEvents.emit('village-command', 'stop', source); const stopped = { x: f.player.x, y: f.player.y };
    for (let i = 0; i < 200; i++) f.frame(); expect(f.player).toMatchObject(stopped); expect(f.finish).not.toHaveBeenCalled();
    gameEvents.emit('village-command', 'reset', source); expect(f.player).toMatchObject({ x: 640, y: 1370 });
    expect(f.controller.session?.variables).toEqual({}); expect(f.controller.session?.delivered).toBe(0);
    gameEvents.emit('village-command', 'close', source); expect(f.controller.active).toBe(false); expect(f.viewport).toHaveBeenLastCalledWith(0, 0, 1280, 800); f.controller.destroy();
  });
  it('kann Einzelschritte einschließlich ganzer Wegaktionen ausführen und akzeptiert keinen geänderten Nachweis', () => {
    const f = fixture('v02-garden'); const source = VILLAGE_SOLUTIONS['v02-garden'];
    gameEvents.emit('village-command', 'step', source); expect(f.controller.session?.variables).toEqual({ geliefert: 0 });
    expect(f.controller.session?.status).toBe('paused');
    gameEvents.emit('village-command', 'run', source); f.pump(() => f.controller.session?.status === 'success'); expect(f.finish).not.toHaveBeenCalled();
    gameEvents.emit('village-command', 'next-trial', source + '\n// bearbeitet'); expect(f.controller.session?.trial).toBe(0);
    f.controller.destroy();
  });
});
