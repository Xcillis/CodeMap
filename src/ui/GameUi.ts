import { facingOf, FACING_LABELS } from '../combat/Movement';
import { partyMembers } from '../combat/Party';
import { gameEvents, type DialogPayload } from '../game/events';
import { touchInput, type TouchDirection } from '../input/TouchInput';
import { loadProgress, saveProgress, saveProgramDraft } from '../gameplay/LocalProgress';
import { compileActionPlan } from '../combat/DecisionProgram';
import type { ActionFrame, ArkanId, EncounterState, ProgramSources } from '../combat/types';
import type { PlaybackState } from '../combat/Playback';
import { availableCommands, COMMAND_CATEGORIES, commandSource, type CommandCategory } from '../combat/CommandCatalog';
import { SnapEditor } from './SnapEditor';
import { ProgramDrag } from './ProgramDrag';
import { ARKANA_IDS, ARKANA_SPECIES, isArkanId, type SkillId } from '../gameplay/ArkanaCatalog';
import type { EncounterPresentation, LessonId, QuestCompletion } from '../gameplay/WorldQuests';
import { ACTIONS, actionLabel } from '../combat/ActionCatalog';
import { cooldownLabels, intentLabel, statusLabels } from '../combat/CombatPresentation';
import { setLearningText } from './LearningText';
import { runeProgress } from '../combat/PuzzlePresentation';
import { QuestCompletionView } from './QuestCompletionView';
import { QuestBriefingView } from './QuestBriefingView';
import { arkanaPortrait } from './ArkanaPortrait';
import { ProgramFeedbackView, selectSourceLine } from './ProgramFeedbackView';
import { programFeedback } from '../programming/ProgramFeedback';
import { encounterFeedback } from './EncounterFeedback';

type EditorMode = 'blocks' | 'text';

export class GameUi {
  private editorMode: EditorMode = 'text';
  private selectedActor: ArkanId = 'moosling';
  private mission: string | number = 1;
  private selectedCategory: CommandCategory = 'movement';
  private sources: ProgramSources = {};
  private drafts: Record<string, string> = {};
  private workspaceDrafts: Record<string, string> = {};
  private blockErrors: Record<string, string | undefined> = {};
  private pendingDialogAction: DialogPayload['action'];
  private snap?: SnapEditor;
  private readonly panel = this.el<HTMLElement>('battle-panel');
  private readonly text = this.el<HTMLTextAreaElement>('program-source');
  private readonly feedback = this.el<HTMLElement>('battle-feedback');
  private readonly drag: ProgramDrag;
  private readonly completion = new QuestCompletionView(() => gameEvents.emit('battle-exit'), (id: LessonId) => {
    this.capture(); gameEvents.emit('quest-continue', id);
  });
  private readonly briefing = new QuestBriefingView(() => this.resize(), () => {
    const target = this.editorMode === 'text' ? this.text : this.el('program-area-title'); target.focus({ preventScroll: true });
  });
  private playbackState: PlaybackState = 'idle';
  private activeFrame?: ActionFrame<EncounterState>;
  private presentation?: EncounterPresentation;
  private skills?: Partial<Record<ArkanId, readonly SkillId[]>>;
  private failureActor?: ArkanId;
  private readonly failure = new ProgramFeedbackView('battle-failure', (line) => {
    if (this.failureActor) this.selectActor(this.failureActor);
    const map = compileActionPlan(this.text.value, this.selectedActor).sourceMap;
    const path = Object.keys(map ?? {}).find((key) => map![key] === line);
    if (this.editorMode === 'blocks' && path) { this.snap?.showPath(path); return; }
    this.setMode('text'); selectSourceLine(this.text, line);
  });

  constructor() {
    this.el('battle-card').querySelector('.battle-header')!.after(this.failure.element);
    this.drag = new ProgramDrag(this.panel, this.el('program-drop-area'), () => [], (item) => {
      if (item.kind === 'command' && this.editorMode === 'text') this.insertTextCommand(item.command);
    });
    gameEvents.on('quest-updated', (objective: string, complete: boolean) => {
      setLearningText(this.el('quest-text'), objective);
      this.el('hud').classList.toggle('complete', complete);
    });
    gameEvents.on('interaction-hint', (text: string) => {
      const hint = this.el('interaction-hint');
      if (hint.textContent !== text) hint.textContent = text;
      const reading = text.endsWith('Wegweiser lesen');
      this.el('interact-button').querySelector('span')!.textContent = reading ? 'LESEN' : 'REDEN';
      this.el('interact-button').setAttribute('aria-label', reading ? 'Wegweiser lesen' : 'Interagieren');
    });
    gameEvents.on('dialog-opened', (dialog: DialogPayload) => {
      this.pendingDialogAction = dialog.action;
      this.el('dialog-speaker').textContent = dialog.speaker;
      setLearningText(this.el('dialog-text'), dialog.text);
      this.el('dialog-close').textContent = dialog.actionLabel ?? 'Verstanden';
      this.el('dialog-dismiss').hidden = !dialog.action;
      this.el('dialog').hidden = false;
      this.el('dialog-close').focus();
    });
    this.click('dialog-close', () => {
      this.el('dialog').hidden = true;
      gameEvents.emit('dialog-closed');
      if (this.pendingDialogAction) gameEvents.emit('campaign-action', this.pendingDialogAction);
      this.pendingDialogAction = undefined;
    });
    this.click('dialog-dismiss', () => { this.el('dialog').hidden = true; this.pendingDialogAction = undefined; gameEvents.emit('dialog-closed'); });
    gameEvents.on('battle-opened', (programs: ProgramSources, mission: string | number, skills?: Partial<Record<ArkanId, readonly SkillId[]>>, presentation?: EncounterPresentation) => this.open(programs, mission, skills, presentation));
    gameEvents.on('battle-closed', () => {
      this.snap?.closeTransientUi();
      this.setExpanded(false);
      this.completion.clear();
      this.capture(); this.drag.cancel(); this.panel.hidden = true;
      this.exploration(true);
    });
    gameEvents.on('quest-completed', (completion: QuestCompletion) => {
      if (this.panel.hidden || this.presentation?.mode !== 'lesson' || completion.lesson !== this.mission) return;
      this.drag.cancel(); this.snap?.closeTransientUi(); this.el('editor-tooltip').hidden = true; this.completion.show(completion);
    });
    gameEvents.on('quest-continue-error', (message: string) => this.completion.error(message));
    gameEvents.on('battle-updated', (state: EncounterState, feedback: string) => this.update(state, feedback));
    gameEvents.on('battle-playback', (state: PlaybackState) => {
      if (state === 'running') { this.briefing.workStarted(); this.setExpanded(false); }
      this.playbackState = state; this.applyPlaybackState();
    });
    gameEvents.on('battle-frame', (frame: ActionFrame<EncounterState>) => {
      this.activeFrame = frame;
      if (frame.actor !== 'konstrukt') this.selectActor(frame.actor);
      this.showTrace();
    });
    gameEvents.on('battle-trace-clear', () => { this.activeFrame = undefined; this.showTrace(); });
    gameEvents.on('battle-next-available', (available: boolean) => { this.el('battle-next-mission').hidden = !available; });
    gameEvents.on('arkan-selected', (actor: ArkanId) => this.selectActor(actor));
    this.el('arkan-tabs').addEventListener('click', (event) => {
      const button = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-actor]') : null;
      if (isArkanId(button?.dataset.actor)) this.selectActor(button.dataset.actor);
    });
    this.click('blocks-mode', () => this.setMode('blocks'));
    this.click('text-mode', () => this.setMode('text'));
    this.click('battle-step', () => this.execute('battle-step'));
    this.click('battle-run-program', () => this.execute('battle-run-program'));
    this.click('battle-pause', () => gameEvents.emit('battle-pause'));
    this.el<HTMLSelectElement>('battle-speed').addEventListener('change', (event) => gameEvents.emit('battle-speed', Number((event.target as HTMLSelectElement).value)));
    this.text.addEventListener('scroll', () => this.highlightLine());
    this.click('battle-restart', () => { this.failure.clear(); gameEvents.emit('battle-restart'); });
    this.click('battle-next-mission', () => gameEvents.emit('battle-next-mission'));
    this.click('battle-exit', () => gameEvents.emit('battle-exit'));
    this.click('editor-expand', () => this.setExpanded(!this.panel.classList.contains('editor-expanded')));
    this.click('interact-button', () => touchInput.requestInteraction());
    this.text.addEventListener('input', () => {
      if (this.playbackState !== 'idle') return;
      this.programChanged();
      this.blockErrors[this.key()] = undefined;
      this.capture();
    });
    this.el('command-entries').addEventListener('click', (event) => {
      const button = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-command]') : null;
      if (button) this.insertTextCommand(button.dataset.command ?? '');
    });
    document.querySelectorAll<HTMLButtonElement>('[data-direction]').forEach((button) => {
      const direction = button.dataset.direction as TouchDirection;
      button.addEventListener('pointerdown', (event) => { event.preventDefault(); touchInput.setDirection(direction, true); });
      for (const name of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(name, () => touchInput.setDirection(direction, false));
    });
    for (const [id, text] of Object.entries({ 'battle-step': 'Führt einen Spielschritt aller Arkane aus. Während einer Pause: nächste einzelne Aktion.', 'battle-run-program': 'Startet die Mission neu und spielt alle verbundenen Programme sichtbar ab.', 'battle-pause': 'Pausiert die Wiedergabe oder setzt sie fort. Neu starten beendet den Versuch.', 'battle-restart': 'Setzt die Aufgabe zurück. Deine Programme bleiben erhalten.', 'blocks-mode': 'Verbinde Blöcke unter dem Startblock. Ihre Reihenfolge bestimmt, was dein Arkana nacheinander tut.', 'text-mode': 'Dasselbe Programm als Text bearbeiten.' })) {
      const element = this.el(id);
      element.setAttribute('aria-describedby', 'editor-tooltip');
      for (const event of ['mouseenter', 'focus']) element.addEventListener(event, () => { this.el('editor-tooltip').textContent = text; this.el('editor-tooltip').hidden = false; });
      for (const event of ['mouseleave', 'blur']) element.addEventListener(event, () => { this.el('editor-tooltip').hidden = true; });
    }
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => this.resize()); observer.observe(this.panel); observer.observe(this.el('editor-columns'));
    }
    window.addEventListener('resize', () => this.resize());
  }

  private key(): string { return `${this.mission}:${this.selectedActor}`; }

  private renderActors(): void {
    const order = [...Object.keys(this.sources).filter(isArkanId), ...ARKANA_IDS.filter((id) => this.sources[id] === undefined)];
    this.el('arkan-tabs').replaceChildren(...order.map((actor) => {
      const button = document.createElement('button'); button.id = `select-${actor}`; button.type = 'button';
      button.dataset.actor = actor; button.hidden = this.sources[actor] === undefined;
      const avatar = document.createElement('span'); avatar.className = `arkan-avatar ${actor}-avatar`; avatar.setAttribute('aria-hidden', 'true'); avatar.append(arkanaPortrait(actor));
      const name = document.createElement('span'); name.className = 'arkan-name'; name.textContent = ARKANA_SPECIES[actor].name;
      const state = document.createElement('span'); state.className = 'arkan-selection-state';
      button.append(avatar, name, state); return button;
    }));
  }

  private renderAdditionalHealth(state: EncounterState): void {
    this.el('battle-status').querySelectorAll('[data-additional-health]').forEach((element) => element.remove());
    for (const unit of state.additionalAllies ?? []) {
      const label = document.createElement('label'); label.dataset.additionalHealth = unit.id;
      label.id = `${unit.id}-health-status`; label.htmlFor = `${unit.id}-health`;
      const name = document.createElement('span'); name.textContent = unit.name;
      const text = document.createElement('span'); text.textContent = `${unit.hp}/${unit.maxHp}`;
      const bar = document.createElement('progress'); bar.id = `${unit.id}-health`; bar.max = unit.maxHp; bar.value = unit.hp; bar.textContent = `${unit.hp} von ${unit.maxHp}`;
      label.append(name, text, bar); this.el('enemy-health-status').before(label);
    }
  }

  private open(programs: ProgramSources, mission: number | string, skills?: Partial<Record<ArkanId, readonly SkillId[]>>, presentation?: EncounterPresentation): void {
    this.failure.clear(); this.failureActor = undefined;
    const continued = !this.panel.hidden;
    if (continued) this.capture();
    this.setExpanded(false);
    this.completion.clear(); this.el('battle-exit').textContent = 'Zur Erkundung';
    this.drag.cancel(); this.panel.hidden = false; this.exploration(false);
    this.mission = mission;
    this.skills = skills;
    this.presentation = presentation;
    this.el('battle-intent').hidden = true; this.el('ability-state').hidden = true;
    this.el('lesson-trial').hidden = true;
    this.el('lesson-trial-summary').hidden = true; this.briefing.open(presentation);
    this.sources = {};
    const progress = loadProgress();
    for (const actor of Object.keys(programs).filter(isArkanId)) if (programs[actor] !== undefined) {
      const key = `${mission}:${actor}`;
      this.sources[actor] = this.drafts[key] ?? progress.programs[key] ?? programs[actor];
    }
    this.selectedActor = Object.keys(programs).find(isArkanId) ?? 'moosling';
    this.renderActors();
    this.el('battle-title').textContent = `${presentation?.mode === 'lesson' ? 'LERNQUEST' : 'FREIES TRAINING'} – ${presentation?.title.toUpperCase() ?? 'RUNENSKRIPT'}`;
    this.el('battle-next-mission').hidden = true;
    this.loadActor(); this.resize();
    if (continued) this.el('briefing-ready').focus();
  }

  private selectActor(actor: ArkanId): void {
    if (this.sources[actor] === undefined || actor === this.selectedActor) return;
    this.capture(); this.drag.cancel(); this.selectedActor = actor; this.loadActor();
  }

  private loadActor(): void {
    this.text.value = this.sources[this.selectedActor] ?? '';
    this.editorMode = 'text';
    const parsed = compileActionPlan(this.text.value, this.selectedActor);
    const mode = parsed.nodes ? loadProgress().editorMode : 'text';
    this.setMode(mode, true);
    this.el('program-owner').textContent = `Du programmierst gerade: ${ARKANA_SPECIES[this.selectedActor].name}`;
    this.el('program-help').textContent = `Jeder Textbefehl gehört zum ausgewählten Arkana, z. B. ${this.selectedActor}.moveForward(). Höchstens 64 ausgeführte Aktionen einschließlich Drehungen. Verfügbare Befehle stehen in der Bibliothek.`;
    this.panel.dataset.programActor = this.selectedActor;
    for (const actor of Object.keys(this.sources).filter(isArkanId)) {
      this.el(`select-${actor}`).setAttribute('aria-pressed', String(actor === this.selectedActor));
      this.el(`select-${actor}`).classList.toggle('editor-mode-active', actor === this.selectedActor);
      const state = this.el(`select-${actor}`).querySelector('.arkan-selection-state');
      if (state) state.textContent = actor === this.selectedActor ? 'Ausgewählt' : 'Auswählen';
    }
    this.renderLibrary();
    this.applyPlaybackState(); this.showTrace();
  }

  private setMode(mode: EditorMode, loading = false): void {
    this.drag.cancel();
    if (!loading && mode === this.editorMode) return;
    if (!loading) this.capture();
    const parsed = compileActionPlan(this.text.value, this.selectedActor);
    if (mode === 'blocks' && !parsed.nodes) { this.showError(parsed.error ?? 'Ungültiger Text.', this.selectedActor); return; }
    this.editorMode = mode;
    this.el('block-editor').hidden = mode !== 'blocks'; this.text.hidden = mode !== 'text';
    this.el('editor-columns').classList.toggle('snap-mode', mode === 'blocks');
    for (const option of ['blocks', 'text']) {
      this.el(`${option}-mode`).classList.toggle('editor-mode-active', mode === option);
      this.el(`${option}-mode`).setAttribute('aria-pressed', String(mode === option));
    }
    if (mode === 'blocks') {
      this.snap ??= new SnapEditor(this.el('snap-editor'), () => {
        if (this.editorMode === 'blocks' && this.playbackState === 'idle') { this.programChanged(); this.capture(); }
      });
      const saved = this.workspaceDrafts[this.key()] ?? loadProgress().blockWorkspaces[this.key()];
      try { this.snap.load(parsed.nodes!, this.selectedActor, this.catalogMission, saved || undefined, this.skillsFor(this.selectedActor)); }
      catch { this.snap.load(parsed.nodes!, this.selectedActor, this.catalogMission, undefined, this.skillsFor(this.selectedActor)); }
      this.capture();
    }
    saveProgress({ editorMode: mode });
    this.applyPlaybackState(); this.showTrace();
    this.resize();
  }

  private capture(): void {
    if (this.editorMode === 'blocks' && this.snap) {
      this.workspaceDrafts[this.key()] = this.snap.save();
      try {
        this.text.value = this.snap.source();
        this.blockErrors[this.key()] = undefined;
        if (this.snap.hasLooseBlocks()) this.feedback.textContent = 'Lose Blöcke bleiben als Entwurf liegen und werden beim Ausführen ignoriert.';
      } catch (error) { this.feedback.textContent = String(error); this.blockErrors[this.key()] = String(error); }
    }
    this.sources[this.selectedActor] = this.text.value;
    this.drafts[this.key()] = this.text.value;
    saveProgramDraft(this.mission, this.selectedActor, this.text.value);
    saveProgress({ blockWorkspaces: { ...loadProgress().blockWorkspaces, ...this.workspaceDrafts } });
  }

  private execute(event: string): void {
    if (event === 'battle-step' && this.playbackState === 'paused') { gameEvents.emit(event, {}); return; }
    if (this.playbackState !== 'idle') return;
    this.capture();
    const blockError = Object.keys(this.sources).map((actor) => this.blockErrors[`${this.mission}:${actor}`]).find(Boolean);
    if (blockError) { this.showError(blockError); return; }
    for (const actor of Object.keys(this.sources).filter(isArkanId)) {
      const parsed = compileActionPlan(this.sources[actor] ?? '', actor);
      if (parsed.error) { this.showError(parsed.error, actor); return; }
    }
    this.failure.clear();
    gameEvents.emit(event, { ...this.sources });
  }

  private renderLibrary(): void {
    const commands = availableCommands(this.selectedActor, this.catalogMission, this.skillsFor(this.selectedActor));
    const categories = COMMAND_CATEGORIES.filter((category) => commands.some((command) => command.category === category.id));
    if (!categories.some((category) => category.id === this.selectedCategory)) this.selectedCategory = categories[0]?.id ?? 'movement';
    this.el('command-categories').replaceChildren(...categories.map((category) => {
      const button = document.createElement('button'); button.type = 'button'; button.id = `category-${category.id}`;
      button.style.setProperty('--category-color', category.color); button.setAttribute('aria-pressed', String(category.id === this.selectedCategory));
      const dot = document.createElement('span'); dot.className = 'category-dot';
      button.append(dot, document.createTextNode(category.label));
      button.addEventListener('click', () => { this.selectedCategory = category.id; this.renderLibrary(); this.el(button.id).focus(); });
      return button;
    }));
    this.el('command-category-title').textContent = categories.find((category) => category.id === this.selectedCategory)?.label ?? '';
    this.el('command-availability').textContent = `Gelernte Befehle für ${this.selectedActor}`;
    this.el('command-entries').replaceChildren(...commands.filter((command) => command.category === this.selectedCategory).map((command) => {
      const button = document.createElement('button'); button.type = 'button'; button.dataset.command = command.id;
      const title = document.createElement('strong'); title.textContent = command.label;
      const code = document.createElement('code'); code.textContent = command.syntax(this.selectedActor);
      const description = document.createElement('span'); description.textContent = command.description;
      button.append(title, code, description); button.title = command.description; return button;
    }));
    this.el('editor-tooltip').hidden = true;
    this.applyPlaybackState();
  }

  private insertTextCommand(id: string): void {
    if (this.playbackState !== 'idle') return;
    const command = availableCommands(this.selectedActor, this.catalogMission, this.skillsFor(this.selectedActor)).find((entry) => entry.id === id);
    if (!command || this.editorMode !== 'text') return;
    const snippet = commandSource(command, this.selectedActor);
    this.text.setRangeText(`${this.text.value.trim() ? '\n' : ''}${snippet}`, this.text.selectionStart, this.text.selectionEnd, 'end');
    this.programChanged();
    this.blockErrors[this.key()] = undefined; this.capture();
  }

  private update(state: EncounterState, feedback: string): void {
    if (state.outcome === 'ongoing') this.completion.clear();
    const trial = state.lessonTrial;
    const runes = runeProgress(state);
    this.el('lesson-trial').hidden = !trial && !runes;
    this.el('lesson-trial-summary').hidden = !trial && !runes;
    if (trial) this.el('lesson-trial-summary').textContent = `Situation ${trial.current}/${trial.total} · ${trial.passed}/${trial.total} geschafft`;
    if (trial) setLearningText(this.el('lesson-trial'), `Situation ${trial.current}/${trial.total}: ${trial.title}. ${trial.passed}/${trial.total} geschafft. ${trial.message}`);
    else if (runes) {
      this.el('lesson-trial-summary').textContent = `${runes.kind === 'safeguards' ? 'Sicherungsrunen' : 'Runen'} ${runes.activated}/${runes.total}`;
      setLearningText(this.el('lesson-trial'), runes.kind === 'safeguards' ? runes.summary : `${runes.summary}. Innen bearbeitest du eine Reihe; außen wiederholst du den ganzen Reihenablauf.`);
    }
    setLearningText(this.feedback, feedback); this.el('battle-round').textContent = String(state.tick);
    const failure = encounterFeedback(state, feedback, this.presentation?.hints[0]);
    if (failure) { this.failureActor = this.activeFrame?.actor !== 'konstrukt' ? this.activeFrame?.actor : undefined; this.failure.show(failure); }
    else this.failure.clear();
    this.el('battle-orientation').textContent = partyMembers(state).map((unit) => `${unit.name}: ${FACING_LABELS[facingOf(unit)]}`).join(' · ');
    const intent = intentLabel(state); this.el('battle-intent').textContent = intent; this.el('battle-intent').hidden = !intent;
    const descriptions = [...partyMembers(state), state.enemy].filter((unit) => Boolean(unit)).flatMap((unit) => {
      if (!unit) return []; const labels = [...statusLabels(unit), ...cooldownLabels(unit)]; return labels.length ? [`${unit.name}: ${labels.join(' · ')}`] : [];
    });
    for (const surface of state.surfaces ?? []) descriptions.push(`Feld ${surface.x + 1}/${surface.y + 1}: ${surface.kind === 'water' ? 'Wasser, blockiert' : 'Eis, begehbar'}`);
    this.el('ability-state-text').textContent = descriptions.join('\n'); this.el('ability-state').hidden = !descriptions.length;
    for (const [prefix, actor] of [['player', state.player], ['companion', state.companion], ['enemy', state.enemy]] as const) {
      if (!actor) continue;
      const bar = this.el<HTMLProgressElement>(`${prefix}-health`); bar.max = actor.maxHp; bar.value = actor.hp;
      this.el(`${prefix}-health-text`).textContent = `${actor.hp}/${actor.maxHp}`;
      if (prefix !== 'enemy') this.el(`${prefix}-health-name`).textContent = actor.name;
    }
    this.renderAdditionalHealth(state);
    this.el('companion-health-status').hidden = !state.companion;
    this.el('enemy-health-status').hidden = !state.enemy;
    this.el('battle-status').classList.toggle('puzzle-status', !state.enemy);
    this.el('battle-status').classList.toggle('trio-status', partyMembers(state).length > 2);
    this.el<HTMLButtonElement>('battle-step').disabled = state.outcome !== 'ongoing';
    this.applyPlaybackState();
    this.el('battle-log').replaceChildren(...state.log.map((line) => { const item = document.createElement('li'); item.textContent = line; return item; }));
  }

  private exploration(visible: boolean): void { for (const id of ['hud', 'touch-controls', 'interaction-hint', 'world-tools']) this.el(id).classList.toggle('screen-hidden', !visible); }
  private skillsFor(actor: ArkanId): readonly SkillId[] | undefined { return this.skills ? this.skills[actor] ?? [] : undefined; }
  private get catalogMission(): number { return typeof this.mission === 'number' ? this.mission : 0; }
  private programChanged(): void {
    this.failure.clear();
    this.completion.clear();
    this.activeFrame = undefined; this.showTrace();
    this.el<HTMLButtonElement>('battle-step').disabled = false;
  }
  private showError(message: string, actor?: ArkanId): void {
    this.feedback.textContent = message; this.failureActor = actor;
    const feedback = programFeedback(message);
    if (actor) feedback.cause = `${ARKANA_SPECIES[actor].name}: ${feedback.cause}`;
    this.failure.show(feedback);
  }
  private applyPlaybackState(): void {
    const locked = this.playbackState !== 'idle';
    this.text.readOnly = locked;
    this.snap?.setReadOnly(locked);
    this.el<HTMLButtonElement>('battle-pause').disabled = !locked;
    this.el('battle-pause').textContent = this.playbackState === 'paused' ? 'Fortsetzen' : 'Pause';
    this.el<HTMLButtonElement>('battle-run-program').disabled = locked;
    if (locked) this.el<HTMLButtonElement>('battle-step').disabled = this.playbackState !== 'paused';
    this.el<HTMLButtonElement>('battle-next-mission').disabled = locked;
    this.el('editor-columns').classList.toggle('execution-locked', locked);
    this.panel.querySelectorAll<HTMLButtonElement>('[data-command]').forEach((button) => { button.disabled = locked; });
  }

  private showTrace(): void {
    const frame = this.activeFrame;
    const trace = this.el('execution-trace');
    trace.hidden = !frame;
    const own = frame && frame.actor === this.selectedActor;
    this.snap?.highlight(own ? frame.trace?.path : undefined);
    // Mode changes may reformat the source. The structural path remains stable.
    const line = own && frame.trace ? compileActionPlan(this.text.value, this.selectedActor).sourceMap?.[frame.trace.path] : undefined;
    if (line) this.text.dataset.activeLine = String(line); else delete this.text.dataset.activeLine;
    this.el('active-code-line').hidden = !line || this.editorMode !== 'text';
    this.el('active-code-line').textContent = line ? `Aktive Zeile: ${line}` : '';
    if (line && this.editorMode === 'text' && this.text.clientHeight) {
      const height = Number.parseFloat(getComputedStyle(this.text).lineHeight) || 22;
      const top = (line - 1) * height;
      if (top < this.text.scrollTop || top + height > this.text.scrollTop + this.text.clientHeight) this.text.scrollTop = Math.max(0, top - height);
    }
    this.highlightLine();
    if (!frame) return;
    const name = frame.actor === 'konstrukt' ? 'Konstrukt' : ARKANA_SPECIES[frame.actor].name;
    const loops = frame.trace?.loops.map((loop) => loop.kind === 'while' ? `Solange-Durchlauf ${loop.iteration}` : `Durchlauf ${loop.iteration} von ${loop.total}`).join(' · ');
    const queries = { enemyAlive: 'Gegner lebt', enemyChilled: 'Gegner gekühlt', enemyFrozen: 'Gegner eingefroren', allyBurning: 'Verbündeter brennt', waterAhead: 'Wasser voraus', iceAhead: 'Eis voraus', pathAheadClear: 'Weg voraus frei', pathRightClear: 'Weg rechts frei', enemyAdjacent: 'Gegner direkt daneben', allyInjured: 'Verbündeter verletzt', enemyBurning: 'Gegner brennt' };
    const conditions = frame.trace?.conditions.map((condition) => `${queries[condition.condition ?? 'enemyAdjacent']}: ${condition.value ? 'ja' : 'nein'}`).join(' · ');
    trace.textContent = [name, frame.periodic ? 'Anhaltende Wirkung' : frame.actor === 'konstrukt' ? ACTIONS[frame.action].label : actionLabel(frame.action, frame.actor), loops, conditions].filter(Boolean).join(' · ');
  }

  private highlightLine(): void {
    const line = Number(this.text.dataset.activeLine);
    if (!line) { this.text.style.backgroundImage = ''; return; }
    const style = getComputedStyle(this.text);
    const height = Number.parseFloat(style.lineHeight) || 22;
    const top = (Number.parseFloat(style.paddingTop) || 0) + (line - 1) * height - this.text.scrollTop;
    this.text.style.backgroundImage = 'linear-gradient(#e9cf7040, #e9cf7040)';
    this.text.style.backgroundSize = `100% ${height}px`;
    this.text.style.backgroundPosition = `0 ${top}px`;
    this.text.style.backgroundRepeat = 'no-repeat';
  }
  private resize(): void {
    if (this.panel.hidden) return;
    if (this.editorMode === 'blocks') this.snap?.resize();
    const rect = this.panel.getBoundingClientRect(); if (!rect.width) return;
    const stacked = rect.width > window.innerWidth * .85;
    gameEvents.emit('battle-viewport', { width: stacked ? window.innerWidth : Math.max(1, rect.left - 8), height: stacked ? Math.max(1, rect.top - 8) : window.innerHeight });
  }
  private setExpanded(expanded: boolean): void {
    this.panel.classList.toggle('editor-expanded', expanded);
    this.el('editor-expand').setAttribute('aria-pressed', String(expanded));
    this.el('editor-expand').textContent = expanded ? 'Arena & Editor' : 'Editor vergrößern'; this.resize();
  }
  private click(id: string, handler: () => void): void { this.el(id).addEventListener('click', handler); }
  private el<T extends HTMLElement = HTMLElement>(id: string): T {
    const element = document.getElementById(id); if (!element) throw new Error(`UI-Element #${id} fehlt.`); return element as T;
  }
}
