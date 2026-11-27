import type Phaser from 'phaser';
import { gameEvents } from '../game/events';
import { getVillageJob, jobReady, type VillageJobId, type VillageProgress } from '../gameplay/VillageJobs';
import { VillageJobSession, type VillageRunView } from '../gameplay/VillageJobSession';
import { loadProgress } from '../gameplay/LocalProgress';
import type { MapPoint } from '../gameplay/VillagePlaces';
import { REGION_SIZES } from '../gameplay/WorldRegions';
import { findWalkPath } from '../gameplay/WalkPath';
import { villageBlocked } from './VillageLayout';
import { deliveredFlourCount } from './VillageWorksiteLayout';

export type VillageCommand = 'run' | 'step' | 'pause' | 'resume' | 'stop' | 'reset' | 'close';
export class VillageAutomationController {
  active = false;
  session?: VillageJobSession;
  private source = '';
  private anchor: MapPoint = { x: 0, y: 0 };
  private path: MapPoint[] = [];
  private clock = 0;
  private stuck = 0;
  private previous?: MapPoint;
  private single = false;
  private passed = 0;
  private terminalHandled = false;
  private condition?: VillageRunView['condition'];
  private transitionMs = 0;
  private transitionPaused = false;
  private stepMode = false;
  private readonly command = (command: VillageCommand, source: string) => this.handle(command, source);
  private readonly layout = (size: { width: number; height: number }) => {
    if (this.active && Number.isFinite(size.width) && Number.isFinite(size.height)) this.scene.cameras.main.setViewport(0, 0, Math.max(240, size.width), Math.max(180, size.height));
  };
  constructor(private readonly scene: Phaser.Scene, private readonly player: Phaser.GameObjects.Arc, private readonly progress: () => VillageProgress,
    private readonly finish: (id: VillageJobId, trials: number) => boolean) {
    gameEvents.on('village-command', this.command); gameEvents.on('village-layout', this.layout);
  }
  open(id: VillageJobId): void {
    if (!jobReady(id, this.progress())) return;
    if (this.active) this.close();
    this.anchor = { x: this.player.x, y: this.player.y }; this.active = true; this.passed = 0;
    this.session = new VillageJobSession(id); this.source = loadProgress().programs[`village:${id}:hero`] ?? getVillageJob(id).starter;
    this.body.setVelocity(0, 0); gameEvents.emit('village-job-opened', id, this.source); this.publish();
  }
  private get body(): Phaser.Physics.Arcade.Body { return this.player.body as Phaser.Physics.Arcade.Body; }
  private handle(command: VillageCommand, source: string): void {
    if (!this.active || !this.session) return;
    if (command === 'close') { this.close(); return; }
    if (command === 'pause') { this.session.pause(); this.transitionPaused = this.transitionMs > 0; this.single = false; this.body.setVelocity(0, 0); }
    if (command === 'resume') { this.transitionPaused = false; if (this.session.status === 'paused') this.stepMode = false; this.session.resume(); }
    if (command === 'stop') { this.transitionMs = 0; this.transitionPaused = false; this.path = []; this.single = false; this.body.setVelocity(0, 0); this.session.stop(); }
    if (command === 'reset') { this.passed = 0; this.session = new VillageJobSession(this.session.id); this.rewind(); }
    if (command === 'run') this.begin(source, 0, false);
    if (command === 'step') {
      if (this.session.status !== 'paused' || source !== this.source) this.begin(source, 0, true);
      if (this.session.status === 'paused') { this.single = true; if (!this.path.length) this.advance(); }
    }
    this.publish();
  }
  private begin(source: string, trial: number, single: boolean): void {
    if (!this.session || typeof source !== 'string') return;
    const next = new VillageJobSession(this.session.id, trial);
    if (!next.start(source)) {
      this.session.stop(); this.session = next; this.source = source; this.transitionMs = 0; this.transitionPaused = false;
      this.condition = undefined; this.path = []; this.single = false; this.body.setVelocity(0, 0); return;
    }
    if (trial === 0) this.passed = 0;
    this.source = source; this.session = next; this.rewind(); this.single = single; this.stepMode = single;
    if (single) this.session.pause();
  }
  private rewind(): void {
    this.path = []; this.clock = 0; this.stuck = 0; this.previous = undefined; this.condition = undefined; this.terminalHandled = false;
    this.transitionMs = 0; this.transitionPaused = false;
    this.body.reset(this.anchor.x, this.anchor.y); this.body.setVelocity(0, 0);
  }
  update(delta: number, blockedByOverlay: boolean): void {
    const session = this.session; if (!this.active || !session) return;
    if (this.transitionMs > 0) {
      this.body.setVelocity(0, 0);
      if (!blockedByOverlay && !this.transitionPaused) {
        this.transitionMs -= Math.min(delta, 100);
        if (this.transitionMs <= 0) { this.begin(this.source, this.passed, this.stepMode); this.publish(); }
      }
      return;
    }
    if (blockedByOverlay || (session.status !== 'running' && !(this.single && session.status === 'paused'))) { this.body.setVelocity(0, 0); return; }
    if (this.path.length) { this.walk(delta); return; }
    if (session.status === 'running') {
      this.clock += Math.min(delta, 100);
      if (this.clock >= 240) {
        this.clock = 0;
        // Batch only cheap control/variable steps. Visible world actions always yield.
        for (let i = 0; i < 16 && session.status === 'running' && !this.path.length; i++) {
          this.advance(); if (session.current?.kind === 'action') break;
        }
      }
    }
  }
  private advance(): void {
    const session = this.session!; const step = session.next();
    if (step?.kind === 'condition') this.condition = { text: step.text, value: step.value };
    if (step?.kind === 'action') {
      try {
        const target = session.movementTarget();
        if (target) {
          const delivered = deliveredFlourCount(this.progress(), session);
          const path = findWalkPath(this.player, target, (point) => villageBlocked(point, undefined, 18, delivered), REGION_SIZES.village);
          if (!path) throw new Error('Kein begehbarer Weg zum Ziel. Setze den Auftrag zurück und versuche es erneut.');
          this.path = path; this.stuck = 0; this.previous = undefined;
        } else { session.completeAction(this.player); this.single = false; }
      } catch (error) { session.fail(error instanceof Error ? error.message : 'Weg konnte nicht geplant werden.'); }
    } else this.single = false;
    this.checkCompletion(); this.publish();
  }
  private walk(delta: number): void {
    const next = this.path[0]; const dx = next.x - this.player.x; const dy = next.y - this.player.y; const distance = Math.hypot(dx, dy);
    if (distance < 4) {
      this.body.reset(next.x, next.y); this.path.shift();
      if (!this.path.length) { this.session!.completeAction(this.player); this.single = false; this.body.setVelocity(0, 0); this.publish(); }
      return;
    }
    if (this.previous && Math.hypot(this.player.x - this.previous.x, this.player.y - this.previous.y) < .2) this.stuck += delta; else this.stuck = 0;
    this.previous = { x: this.player.x, y: this.player.y };
    if (this.stuck > 1800) { this.session!.fail('Die Bewegung ist blockiert. Das Programm wurde sicher angehalten. Setze den Auftrag zurück.'); this.path = []; this.body.setVelocity(0, 0); this.publish(); return; }
    const speed = Math.min(220, distance * 1000 / Math.max(delta, 16)); this.body.setVelocity(dx / distance * speed, dy / distance * speed);
  }
  private checkCompletion(): void {
    if (this.session?.status !== 'success' || this.terminalHandled) return;
    this.terminalHandled = true; this.passed = this.session.trial + 1;
    if (this.passed === this.session.job.trials && !this.finish(this.session.id, this.passed)) this.session.fail('Der Auftrag konnte nicht bestätigt werden. Prüfe die Voraussetzungen im Questjournal.');
    else if (this.passed < this.session.job.trials) {
      this.transitionMs = 1600;
      this.session.message = `✓ Situation ${this.passed}/${this.session.job.trials} geschafft · ${this.session.progress}/${this.session.required} erledigt. Dein Programm funktioniert. Die nächste Situation startet automatisch.`;
    }
  }
  private publish(): void {
    const s = this.session; if (!s) return;
    const view: VillageRunView = { id: s.id, source: this.source, status: s.status, message: s.message, feedback: s.feedback, line: s.feedback?.line ?? s.current?.line ?? 0, step: s.steps, variables: s.variables,
      condition: this.condition, carried: s.carried, progress: s.progress, required: s.required, trial: s.trial + 1, passed: this.passed,
      finalSuccess: s.status === 'success' && this.passed === s.job.trials, moving: this.path.length > 0 && (s.status === 'running' || this.single), transitioning: this.transitionMs > 0, transitionPaused: this.transitionPaused };
    gameEvents.emit('village-updated', view);
  }
  close(): void {
    this.session?.stop(); this.session = undefined; this.path = []; this.transitionMs = 0; this.active = false; this.body.setVelocity(0, 0);
    this.scene.cameras.main.setViewport(0, 0, this.scene.scale.width, this.scene.scale.height); gameEvents.emit('village-job-closed');
  }
  destroy(): void { if (this.active) this.close(); gameEvents.off('village-command', this.command); gameEvents.off('village-layout', this.layout); }
}
