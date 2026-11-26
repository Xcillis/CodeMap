import { FACINGS, FACING_LABELS, facingOf, isTurn } from '../combat/Movement';
import { partyMembers } from '../combat/Party';
import Phaser from 'phaser';
import { BattleSession, missionPrograms } from '../combat/BattleSession';
import { LessonSession } from '../combat/LessonSession';
import type { ActionFrame, EncounterState, Combatant, ProgramSources } from '../combat/types';
import { Playback } from '../combat/Playback';
import { gameEvents } from '../game/events';
import type { WorldEncounter } from '../gameplay/Campaign';
import { getLesson, lessonPrograms, type EncounterPresentation } from '../gameplay/WorldQuests';
import { ARKANA_SPECIES } from '../gameplay/ArkanaCatalog';
import { ACTIONS, actionLabel } from '../combat/ActionCatalog';
import { isAbility } from '../combat/Abilities';
import { ART_KEYS } from '../art/ArtCatalog';
import { characterImage, registerArtFrames } from '../art/ArtSprites';
import { motionSprite, playMotion, registerMotion } from '../art/MotionSprites';
import { arkanaMotion } from '../art/MotionCatalog';
import { runeProgress } from '../combat/PuzzlePresentation';

const TILE = 72;
const GRID_START_X = 110;
const GRID_START_Y = 130;

export class BattleScene extends Phaser.Scene {
  private session: BattleSession | LessonSession = new BattleSession(1);
  private grid!: Phaser.GameObjects.Graphics;
  private actors!: Phaser.GameObjects.Container;
  private effects!: Phaser.GameObjects.Container;
  private visuals = new Map<Combatant['id'], { root: Phaser.GameObjects.Container; marker: Phaser.GameObjects.Arc; figure: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.Arc; label: Phaser.GameObjects.Text; direction: Phaser.GameObjects.Triangle }>();
  private currentFrame?: ActionFrame<EncounterState>;
  private playback = new Playback<ActionFrame<EncounterState>>(
    (frame, duration) => this.animateFrame(frame, duration),
    (state) => {
      gameEvents.emit('battle-playback', state);
      if (state === 'paused' && this.currentFrame) this.render(this.currentFrame.after);
    },
  );
  private heading!: Phaser.GameObjects.Text;
  private subtitle!: Phaser.GameObjects.Text;
  private goalLabel!: Phaser.GameObjects.Text;
  private puzzleLabels!: Phaser.GameObjects.Container;
  private encounter: WorldEncounter = { kind: 'training', mission: 1, team: ['moosling'], skills: { moosling: ARKANA_SPECIES.moosling.supported } };
  private readonly onStep = (sources: ProgramSources) => this.execute(sources);
  private readonly onRunProgram = (sources: ProgramSources) => this.execute(sources, true);
  private readonly onRestart = () => this.restart();
  private readonly onExit = () => this.exit();
  private readonly onContinued = (encounter: WorldEncounter) => { this.encounter = encounter; this.startEncounter(); };
  private readonly onPause = () => this.playback.state === 'paused' ? this.playback.resume() : this.playback.pause();
  private readonly onSpeed = (speed: number) => this.playback.setSpeed(speed);
  private readonly onViewport = ({ width, height }: { width: number; height: number }) => {
    const camera = this.cameras.main;
    camera.setViewport(0, 0, width, height);
    camera.setZoom(Math.min(width / 800, height / 700, 1.4));
    camera.centerOn(400, 350);
  };

  constructor() {
    super('battle');
  }

  create(encounter?: WorldEncounter): void {
    registerArtFrames(this); registerMotion(this);
    this.encounter = encounter?.team ? encounter : { kind: 'training', mission: 1, team: ['moosling'], skills: { moosling: ARKANA_SPECIES.moosling.supported } };
    this.cameras.main.setBackgroundColor('#142c35');
    this.grid = this.add.graphics();
    if (this.textures.exists(ART_KEYS.groundTile)) this.add.tileSprite(GRID_START_X - 8, GRID_START_Y - 8, TILE * 7 + 16, TILE * 7 + 16, ART_KEYS.groundTile).setOrigin(0).setTileScale(1.25).setTint(0x779a85).setDepth(-1);
    this.actors = this.add.container();
    this.effects = this.add.container().setDepth(20);
    this.puzzleLabels = this.add.container().setDepth(11);
    this.heading = this.add.text(GRID_START_X, 52, '', { fontFamily: 'Georgia, serif', fontSize: '30px', color: '#fff0bd' });
    this.subtitle = this.add.text(GRID_START_X, 88, '', { fontSize: '16px', color: '#b8d8cf' });
    this.goalLabel = this.add.text(0, 0, 'Ziel', { fontSize: '13px', color: '#fff2b0', stroke: '#142c35', strokeThickness: 3 }).setOrigin(.5).setDepth(10).setVisible(false);
    gameEvents.on('battle-step', this.onStep);
    gameEvents.on('battle-run-program', this.onRunProgram);
    gameEvents.on('battle-restart', this.onRestart);
    gameEvents.on('battle-exit', this.onExit);
    gameEvents.on('battle-continued', this.onContinued);
    gameEvents.on('battle-viewport', this.onViewport);
    gameEvents.on('battle-pause', this.onPause);
    gameEvents.on('battle-speed', this.onSpeed);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.removeListeners());
    this.startEncounter();
  }

  private startEncounter(): void {
    this.playback.stop(); this.currentFrame = undefined; gameEvents.emit('battle-trace-clear');
    const encounter = this.encounter;
    let programs: ProgramSources;
    let key: number | string;
    let presentation: EncounterPresentation;
    if (encounter.kind === 'lesson') {
      const lesson = getLesson(encounter.lesson);
      this.session = new LessonSession(lesson, encounter.skills);
      programs = lessonPrograms(lesson); key = lesson.id;
      presentation = { title: lesson.title, instructions: lesson.introduction, objective: lesson.objective, hints: lesson.hints, mode: 'lesson' };
      this.subtitle.setText(encounter.team.length > 1 ? `Reihenfolge: ${encounter.team.map((id) => ARKANA_SPECIES[id].name).join(' → ')} · ${lesson.kind === 'combat' && lesson.enemyActive ? 'Aktiver Wächter' : 'Beide Programme tragen bei'}` : lesson.kind === 'puzzle' ? 'Goldene Rune: Ziel · Graue Steine: Hindernisse' : lesson.adaptiveTrials || lesson.enemyActive ? 'Aktiver Wächter: reagiert auf eure Programme.' : 'Das Konstrukt bleibt passiv. Plane deine Fähigkeiten.');
    } else {
      this.session = new BattleSession(encounter.mission, encounter.team, encounter.skills);
      programs = missionPrograms(encounter.mission, encounter.team); key = encounter.mission;
      presentation = { title: encounter.mission === 3 ? encounter.team.length === 3 ? 'Trio-Training' : 'Duo-Training' : encounter.mission === 2 ? 'Aktives Konstrukt' : 'Passives Konstrukt', mode: 'training',
        objective: 'Experimentiere mit allen implementierten Befehlen und besiege das Konstrukt.', hints: [],
        instructions: 'Freie Trainingsarena: Alle implementierten Befehle sind verfügbar. Dieses Training vergibt keine Lernfreigaben und schließt keine Weltquest ab. Gespeicherte Programme der bisherigen Arena bleiben hier verfügbar.' };
      this.subtitle.setText(`Freies Training · Reihenfolge: ${encounter.team.join(' → ')}`);
    }
    this.heading.setText(presentation.title);
    this.render(this.session.snapshot);
    gameEvents.emit('battle-opened', programs, key, encounter.skills, presentation);
    gameEvents.emit('battle-updated', this.session.snapshot, presentation.objective);
    gameEvents.emit('battle-next-available', false);
  }

  private execute(sources: ProgramSources, full = false): void {
    if (this.playback.state === 'paused' && !full) { this.playback.step(); return; }
    if (this.playback.state !== 'idle') return;
    gameEvents.emit('battle-trace-clear');
    const feedback = this.session.execute(sources, full);
    const finalState = this.session.snapshot;
    const questWon = this.encounter.kind === 'lesson' && finalState.outcome === 'victory' && this.session.frames.at(-1)?.after.outcome === 'victory';
    gameEvents.emit('battle-next-available', false);
    this.playback.play([...this.session.frames], () => {
      this.render(finalState);
      gameEvents.emit('battle-updated', finalState, feedback);
      if (questWon && this.encounter.kind === 'lesson') gameEvents.emit('world-quest-victory', this.encounter.lesson);
    });
  }

  private restart(): void {
    this.playback.stop(); this.currentFrame = undefined; gameEvents.emit('battle-trace-clear');
    this.session.reset();
    this.render(this.session.snapshot);
    gameEvents.emit('battle-updated', this.session.snapshot, 'Arena zurückgesetzt. Programme bleiben erhalten.');
    gameEvents.emit('battle-next-available', false);
  }

  private exit(): void {
    this.playback.stop(); this.currentFrame = undefined; gameEvents.emit('battle-trace-clear');
    gameEvents.emit('battle-closed');
    this.scene.stop();
    this.scene.resume('world');
    gameEvents.emit('world-returned');
  }

  private render(state: Readonly<EncounterState>): void {
    const active = this.session instanceof LessonSession && this.session.lesson.kind === 'combat' && Boolean(this.session.lesson.adaptiveTrials?.length);
    if (state.lessonTrial) this.subtitle.setText(`Situation ${state.lessonTrial.current}/${state.lessonTrial.total} · ${state.lessonTrial.passed} geschafft · ${'goal' in state ? 'Wechselnde Weglänge' : active ? 'Aktiver Wächter' : 'Ein Entscheidungsschritt'}`);
    const runes = runeProgress(state);
    if (runes) this.subtitle.setText(runes.kind === 'safeguards' ? runes.summary : `Runenfeld · ${runes.activated}/${runes.total} Runen leuchten · innen Felder, außen Reihen`);
    this.puzzleLabels.removeAll(true);
    this.grid.clear();
    for (let y = 0; y < 7; y += 1) {
      for (let x = 0; x < 7; x += 1) {
        const tileColor = (x + y) % 2 === 0 ? 0x35585a : 0x2b4b4e;
        this.grid.fillStyle(tileColor, this.textures.exists(ART_KEYS.groundTile) ? .42 : 1).fillRect(GRID_START_X + x * TILE, GRID_START_Y + y * TILE, TILE - 3, TILE - 3);
      }
    }
    for (const surface of state.surfaces ?? []) {
      const x = GRID_START_X + surface.x * TILE; const y = GRID_START_Y + surface.y * TILE;
      this.grid.fillStyle(surface.kind === 'water' ? 0x277bab : 0xafe9f4, .95).fillRoundedRect(x + 2, y + 2, TILE - 7, TILE - 7, 5);
      this.puzzleLabels.add(this.add.text(x + TILE / 2, y + TILE / 2, surface.kind === 'water' ? '≈ Wasser' : '❄ Eis', { fontSize: '13px', color: surface.kind === 'water' ? '#ffffff' : '#173d54' }).setOrigin(.5));
    }
    this.goalLabel.setVisible('goal' in state);
    if ('goal' in state) {
      for (const wall of state.walls) {
        const x = GRID_START_X + wall.x * TILE; const y = GRID_START_Y + wall.y * TILE;
        this.grid.fillStyle(0x697279).fillRoundedRect(x + 5, y + 5, TILE - 13, TILE - 13, 8);
        this.grid.lineStyle(3, 0xb4c2b7).lineBetween(x + 18, y + 20, x + TILE - 20, y + TILE - 20);
      }
      const x = GRID_START_X + state.goal.x * TILE + TILE / 2; const y = GRID_START_Y + state.goal.y * TILE + TILE / 2;
      const ready = !runes || runes.activated === runes.total;
      this.grid.fillStyle(ready ? 0xf6d96d : 0x78817b).fillCircle(x, y, 12).lineStyle(3, 0xffe998).strokeCircle(x, y, 27);
      this.goalLabel.setText(ready ? runes?.kind === 'safeguards' ? 'Runenwinde' : 'Ziel' : 'Erst alle blauen Runen').setPosition(x, y + 33);
      for (const rune of state.runes ?? []) {
        const rx = GRID_START_X + rune.x * TILE + TILE / 2; const ry = GRID_START_Y + rune.y * TILE + TILE / 2;
        this.grid.fillStyle(rune.activated ? 0x9fe78e : 0x78cbe6, .25).fillRoundedRect(rx - 30, ry - 30, 60, 60, 8);
        this.grid.fillStyle(rune.activated ? 0xa7eb94 : 0x78cbe6).fillCircle(rx, ry, 12).lineStyle(2, 0xe9ffde).strokeCircle(rx, ry, 19);
        this.puzzleLabels.add(this.add.text(rx, ry, rune.activated ? '✓' : '◇', { fontSize: '17px', color: '#17393b' }).setOrigin(.5));
      }
      runes?.rows.forEach((row, index) => this.puzzleLabels.add(this.add.text(GRID_START_X + TILE * 4 + 7, GRID_START_Y + row.y * TILE + TILE / 2,
        `Reihe ${index + 1} · ${row.activated}/${row.total}`, { fontSize: '14px', color: '#e7f7d9', stroke: '#142c35', strokeThickness: 3 }).setOrigin(0, .5)));
    }
    this.tweens.killAll();
    this.effects.removeAll(true);
    const ids = [...partyMembers(state).map((unit) => unit.id), ...(state.enemy ? [state.enemy.id] : [])];
    for (const [id, visual] of this.visuals) if (!ids.includes(id)) { visual.root.destroy(); this.visuals.delete(id); }
    for (const unit of partyMembers(state)) this.drawActor(unit, unit.id === 'konstrukt' ? 0xc95e58 : ARKANA_SPECIES[unit.id].color, '#e8ffe4');
    if (state.enemy) this.drawActor(state.enemy, 0xc95e58, '#ffe8db');
  }

  private drawActor(actor: Combatant, color: number, textColor: string): void {
    const motionActor = actor.id === 'konstrukt' ? actor.id : arkanaMotion(actor.id, facingOf(actor));
    const x = GRID_START_X + actor.x * TILE + TILE / 2;
    const y = GRID_START_Y + actor.y * TILE + TILE / 2;
    let visual = this.visuals.get(actor.id);
    if (!visual || !visual.root.scene) {
      const art = motionSprite(this, motionActor, 0, 27, 48) ?? characterImage(this, actor.id, 0, 27, 48);
      if (art instanceof Phaser.GameObjects.Sprite) playMotion(art, motionActor, 'idle');
      const marker = this.add.circle(0, 0, 24, color, art ? .13 : 1).setStrokeStyle(2, 0xffffff);
      if (actor.id !== 'konstrukt') marker.setInteractive({ useHandCursor: true }).on('pointerdown', () => gameEvents.emit('arkan-selected', actor.id));
      if (art && actor.id !== 'konstrukt') art.setInteractive({ useHandCursor: true }).on('pointerdown', () => gameEvents.emit('arkan-selected', actor.id));
      const label = this.add.text(0, -30, '', { fontFamily: 'Georgia, serif', fontSize: '9px', align: 'center', color: textColor, stroke: '#142c35', strokeThickness: 2 }).setOrigin(.5);
      const direction = this.add.triangle(0, 37, 0, 0, 14, 6, 0, 12, 0xffe28a).setStrokeStyle(1, 0x243c37).setVisible(actor.id !== 'konstrukt');
      const root = this.add.container(x, y, [marker, ...(art ? [art] : []), label, direction]); this.actors.add(root);
      visual = { root, marker, figure: art ?? marker, label, direction }; this.visuals.set(actor.id, visual);
    }
    visual.root.setPosition(x, y).setScale(1).setAlpha(actor.hp > 0 ? 1 : .3);
    if (visual.figure instanceof Phaser.GameObjects.Sprite) {
      visual.figure.setScale(48 / visual.figure.frame.realHeight);
      if (actor.hp > 0) playMotion(visual.figure, motionActor, 'idle'); else visual.figure.anims.stop();
    } else visual.figure.setScale(visual.figure instanceof Phaser.GameObjects.Image ? 48 / visual.figure.frame.height : 1);
    visual.figure.setAlpha(1);
    visual.marker.setScale(1).setAlpha(1).setStrokeStyle(actor.protection || actor.armor || actor.coveredBy ? 4 : 2, actor.protection || actor.armor || actor.coveredBy ? 0x8cc8e2 : 0xffffff);
    visual.direction.setRotation(FACINGS.indexOf(facingOf(actor)) * Math.PI / 2);
    visual.label.setText(this.actorLabel(actor));
  }

  private actorLabel(actor: Combatant): string {
    const statuses = [actor.burning ? `Brand ${actor.burning.remaining}` : '', actor.chilled ? `Kälte 1/2 · ${actor.chilled.remaining}` : '', actor.frozen ? 'Eingefroren · nächste Aktion entfällt' : ''].filter(Boolean);
    return `${actor.id === 'konstrukt' ? 'Konstrukt' : actor.name} ${actor.hp}/${actor.maxHp}${statuses.length ? `\n${statuses.join(' · ')}` : ''}`;
  }

  private animateFrame(frame: ActionFrame<EncounterState>, duration: number): void {
    this.currentFrame = frame;
    this.render(frame.before);
    gameEvents.emit('battle-frame', frame);
    const units = (state: EncounterState) => [...partyMembers(state), state.enemy].filter((actor): actor is Combatant => Boolean(actor));
    const before = units(frame.before).find((actor) => actor.id === frame.actor)!;
    const after = units(frame.after).find((actor) => actor.id === frame.actor)!;
    const visual = this.visuals.get(frame.actor)!;
    visual.marker.setStrokeStyle(5, 0xffdf6d);
    const motionActor = after.id === 'konstrukt' ? after.id : arkanaMotion(after.id, facingOf(after));
    if (isTurn(frame.action) && !before.frozen) {
      this.tweens.add({ targets: visual.direction, rotation: FACINGS.indexOf(facingOf(before)) * Math.PI / 2 + (frame.action === 'TURN_LEFT' ? -Math.PI / 2 : Math.PI / 2), duration, ease: 'Sine.easeInOut' });
      if (visual.figure instanceof Phaser.GameObjects.Sprite) playMotion(visual.figure, motionActor, 'idle');
    }
    const moved = before.x !== after.x || before.y !== after.y;
    let explanation = '';
    if (frame.effects?.length) {
      for (const effect of frame.effects) {
        const target = this.visuals.get(effect.target); if (!target) continue;
        const unit = units(frame.after).find((candidate) => candidate.id === effect.target); if (unit) this.drawActor(unit, unit.id === 'konstrukt' ? 0xc95e58 : ARKANA_SPECIES[unit.id].color, '#eff5dc');
        const text = this.add.text(effect.tile ? GRID_START_X + effect.tile.x * TILE + TILE / 2 : target.root.x, effect.tile ? GRID_START_Y + effect.tile.y * TILE : target.root.y - 18, effect.kind === 'heal' ? `+${effect.amount} LP` : effect.kind === 'cover' ? `Deckung` : effect.kind === 'guard' ? `Schutz ${effect.amount}` : effect.kind === 'root' ? 'Festgehalten' : effect.kind === 'freeze' ? '❄ Aktion entfällt' : effect.kind === 'cold' ? '❄ Kälte' : effect.kind === 'combo' ? 'Brandfolge' : effect.kind === 'extinguish' ? 'Gelöscht' : effect.kind === 'ice' ? '❄ Eis' : `−${effect.amount}`, { fontSize: '19px', color: effect.kind === 'heal' ? '#acf59b' : effect.kind === 'guard' || effect.kind === 'cover' ? '#aadfff' : effect.kind === 'root' ? '#b8e69d' : '#ffc179', stroke: '#142c35', strokeThickness: 4 }).setOrigin(.5);
        this.effects.add(text); this.tweens.add({ targets: text, y: text.y - 35, alpha: 0, duration: duration * .7 });
        this.tweens.add({ targets: target.figure, alpha: .35, duration: duration * .13, repeat: 1, yoyo: true });
      }
      explanation = frame.effects.map((effect) => effect.text).join(' ');
    } else if (isTurn(frame.action)) {
      explanation = `${ACTIONS[frame.action].label}; Blickrichtung ${FACING_LABELS[facingOf(after)]}`;
    } else if (moved) {
      if (visual.figure instanceof Phaser.GameObjects.Sprite) playMotion(visual.figure, motionActor, 'walk', after.x - before.x);
      this.tweens.add({ targets: visual.root, x: GRID_START_X + after.x * TILE + TILE / 2, y: GRID_START_Y + after.y * TILE + TILE / 2, duration: duration * .6, ease: 'Sine.easeInOut', onComplete: () => { if (visual.figure instanceof Phaser.GameObjects.Sprite) playMotion(visual.figure, motionActor, 'idle'); } });
      explanation = ACTIONS[frame.action].label;
    } else if (isAbility(frame.action) || frame.action === 'WAIT') {
      explanation = frame.after.log.at(-1) ?? ACTIONS[frame.action].label;
      this.tweens.add({ targets: visual.root, scale: 1.08, duration: duration * .25, yoyo: true });
    } else if (frame.action === 'ATTACK') {
      const target = units(frame.after).find((actor) => actor.id !== frame.actor && actor.hp < (units(frame.before).find((old) => old.id === actor.id)?.hp ?? actor.hp));
      if (target) {
        const damage = units(frame.before).find((actor) => actor.id === target.id)!.hp - target.hp;
        const victim = this.visuals.get(target.id)!;
        victim.label.setText(this.actorLabel(target));
        if (frame.actor === 'moosling') {
          const vine = this.add.graphics().lineStyle(4, 0x79c968).lineBetween(visual.root.x, visual.root.y, victim.root.x, victim.root.y);
          this.effects.add(vine);
          this.tweens.add({ targets: vine, alpha: 0, duration: duration * .6 });
          this.tweens.add({ targets: visual.root, scale: 1.08, duration: duration * .16, yoyo: true });
        } else this.tweens.add({ targets: visual.root, x: visual.root.x + Math.sign(victim.root.x - visual.root.x) * 15, y: visual.root.y + Math.sign(victim.root.y - visual.root.y) * 15, duration: duration * .16, yoyo: true });
        this.tweens.add({ targets: victim.figure, alpha: .25, duration: duration * .12, repeat: 2, yoyo: true });
        const text = this.add.text(victim.root.x, victim.root.y - 20, `−${damage}`, { fontSize: '24px', color: '#ffe3a6', stroke: '#142c35', strokeThickness: 4 }).setOrigin(.5);
        this.effects.add(text); this.tweens.add({ targets: text, y: text.y - 40, alpha: 0, duration: duration * .7 });
        explanation = `${frame.actor === 'konstrukt' ? 'Angriff' : actionLabel('ATTACK', frame.actor)} trifft ${target.name} für ${damage} Schaden`;
      } else explanation = 'kann nicht angreifen: Gegner außer Reichweite';
    } else {
      const reason = frame.after.log.at(-1);
      explanation = reason?.includes('blockiert') ? reason : 'hält die Position: Gegner bereits benachbart';
      this.tweens.add({ targets: visual.root, x: visual.root.x + 5, duration: duration * .1, yoyo: true, repeat: 1 });
    }
    gameEvents.emit('battle-updated', frame.after, `${before.name}: ${explanation}.`);
  }

  private removeListeners(): void {
    this.playback.stop(); this.tweens.killAll(); this.visuals.clear();
    gameEvents.off('battle-step', this.onStep);
    gameEvents.off('battle-run-program', this.onRunProgram);
    gameEvents.off('battle-restart', this.onRestart);
    gameEvents.off('battle-exit', this.onExit);
    gameEvents.off('battle-continued', this.onContinued);
    gameEvents.off('battle-viewport', this.onViewport);
    gameEvents.off('battle-pause', this.onPause);
    gameEvents.off('battle-speed', this.onSpeed);
  }
}
