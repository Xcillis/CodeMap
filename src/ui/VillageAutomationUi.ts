import { gameEvents } from '../game/events';
import { getVillageJob, JOB_STATIONS, VILLAGE_JOB_IDS, type VillageJobId } from '../gameplay/VillageJobs';
import type { VillageRunView } from '../gameplay/VillageJobSession';
import { loadProgress, saveProgress, saveProgramDraft } from '../gameplay/LocalProgress';
import { compilePlayerProgram } from '../programming/PlayerProgram';
import { HeroBlockEditor } from './HeroBlockEditor';
import { playerNodesSource } from './HeroBlocks';
import type { VillageCommand } from '../world/VillageAutomationController';
import { setLearningText } from './LearningText';

const descriptions: Record<string, string> = {
  pickUpFlour: 'Einen Mehlsack im Lager aufnehmen. Du kannst nur einen tragen.', deliverFlour: 'Den getragenen Mehlsack an der Bäckerei ablegen.',
  fillBucket: 'Am Brunnen einen Eimer Wasser aufnehmen.', waterGarden: 'Den getragenen Eimer im Garten ausgießen.',
  takeGoods: 'Am Markt die nächste Ware aufnehmen.', storeFruit: 'Einen getragenen Apfel im Obstlager ablegen.', storeOther: 'Ein getragenes Buch im Bücherlager ablegen.',
  nextLantern: 'Zur nächsten Laterne der aktuellen Prüfreihenfolge gehen.', lightLantern: 'Die gewählte erloschene Laterne anzünden. Eine brennende Laterne nicht erneut anzünden.',
  waterNeeded: 'Die benötigte Wassermenge dieser Situation.', goodsAvailable: 'Wahr, solange am Markt noch Waren zu transportieren sind.',
  isApple: 'Wahr, wenn du gerade einen Apfel trägst. Erst nach takeGoods() prüfen.', lanternCount: 'Anzahl der zu kontrollierenden Laternen in dieser Situation.',
  lanternOff: 'Wahr, wenn die mit nextLantern() erreichte Laterne aus ist.',
};

/** A world-editor view, using the existing DOM editor conventions and draft store. */
export class VillageAutomationUi {
  private readonly panel: HTMLElement;
  private readonly source: HTMLTextAreaElement;
  private id?: VillageJobId;
  private view?: VillageRunView;
  private returnFocus?: HTMLElement;
  private mode: 'blocks' | 'text' = 'blocks';
  private blocks?: HeroBlockEditor;
  private blockError?: string;
  private loadingBlocks = false;
  constructor() {
    this.panel = document.createElement('section'); this.panel.id = 'village-editor'; this.panel.hidden = true;
    this.panel.setAttribute('role', 'region'); this.panel.setAttribute('aria-label', 'Eigene Spielfigur programmieren');
    this.panel.innerHTML = `
      <header class="village-editor-header"><div><p class="eyebrow">DORFAUFTRAG · <span id="village-number"></span>/4</p><h2 id="village-title"></h2></div><button id="village-close" type="button">Zur Spielwelt · Esc</button></header>
      <p class="village-owner village-edit-only">Du programmierst: <strong>Deine Spielfigur · hero</strong></p>
      <section id="village-success" class="village-success" hidden><h3>✓ Auftrag abgeschlossen!</h3><p id="village-reward"></p></section>
      <details id="village-goals" class="village-edit-only" open><summary>Ziele &amp; Einführung</summary><p id="village-objective"></p><p id="village-intro"></p><button id="village-minimize" type="button">Ziele minimieren · Programmieren</button></details>
      <details class="village-edit-only"><summary>Tipps</summary><p id="village-hint"></p></details>
      <div class="village-editor-meta"><div class="village-edit-only" role="group" aria-label="Programmiersprache"><button id="village-mode-blocks" type="button" aria-pressed="true">Blocksprache</button><button id="village-mode-text" type="button" aria-pressed="false">Textmodus</button></div><span id="village-trial"></span></div>
      <div id="village-editing">
        <p id="village-block-help">Ziehe Befehle aus der Bibliothek unter den Startblock. Werte und Bedingungen passen in die Lücken. Lose Blöcke werden ignoriert. Variablen findest du in einer eigenen Kategorie.</p>
        <div id="village-blocks" aria-label="Blockprogramm und Befehlsbibliothek"></div>
        <div id="village-text" hidden><div class="village-text-layout"><nav id="village-library" aria-label="Befehlsbibliothek"><h3>Bibliothek</h3><div id="village-commands"></div></nav><div><label for="village-source">Dein Programm · JavaScript</label><textarea id="village-source" class="program-source" spellcheck="false" autocapitalize="off" autocorrect="off" maxlength="8000" aria-describedby="village-message"></textarea></div></div></div>
      </div>
      <p id="village-current" hidden></p>
      <div class="village-debug"><div><strong>Variablen</strong><dl id="village-variables"></dl></div><div><strong>Aktuelle Bedingung</strong><p id="village-condition">Noch nicht geprüft.</p></div></div>
      <p id="village-progress"></p><p id="village-message" role="status"></p>
      <footer class="village-controls"><button id="village-run" type="button">Programm ausführen</button><button id="village-step" type="button">Nächster Schritt</button><button id="village-pause" type="button">Pause</button><button id="village-stop" type="button">Stopp</button><button id="village-reset" type="button">Zurücksetzen</button><button id="village-next" type="button" hidden>Nächste Situation prüfen</button></footer>`;
    (document.getElementById('app') ?? document.body).append(this.panel);
    this.source = this.el<HTMLTextAreaElement>('village-source');
    for (const [id, command] of [['village-run', 'run'], ['village-step', 'step'], ['village-stop', 'stop'], ['village-reset', 'reset'], ['village-close', 'close'], ['village-next', 'next-trial']] as const) this.el(id).addEventListener('click', () => this.command(command));
    this.el('village-pause').addEventListener('click', () => this.command(this.view?.status === 'paused' ? 'resume' : 'pause'));
    this.el('village-mode-blocks').addEventListener('click', () => this.setMode('blocks'));
    this.el('village-mode-text').addEventListener('click', () => this.setMode('text'));
    this.el('village-minimize').addEventListener('click', () => { this.el<HTMLDetailsElement>('village-goals').open = false; if (this.mode === 'text') this.source.focus(); this.layout(); });
    this.source.addEventListener('input', () => this.save());
    this.panel.addEventListener('toggle', () => this.layout(), true);
    gameEvents.on('village-job-opened', (id: VillageJobId, source: string) => this.open(id, source));
    gameEvents.on('village-updated', (view: VillageRunView) => this.render(view));
    gameEvents.on('village-job-closed', () => { this.blocks?.closeTransientUi(); this.blocks?.destroy(); this.blocks = undefined; this.panel.hidden = true; document.body.classList.remove('village-programming'); this.returnFocus?.focus(); this.id = undefined; });
    window.addEventListener('resize', () => this.layout());
    document.addEventListener('keydown', (event) => {
      if (this.panel.hidden) return;
      if (event.key === 'Escape') { event.preventDefault(); this.command('close'); }
      if (event.key === 'Tab' && this.mode === 'text') {
        const controls = Array.from(this.panel.querySelectorAll<HTMLElement>('button:not(:disabled), textarea:not([hidden]), summary, select'))
          .filter((element) => !element.hidden && !element.closest('[hidden]') && (!element.closest('details') || element.tagName === 'SUMMARY' || element.closest('details')!.open));
        const first = controls[0]; const last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!this.panel.contains(document.activeElement) || (!event.shiftKey && document.activeElement === last)) { event.preventDefault(); first?.focus(); }
      }
    });
  }
  private el<T extends HTMLElement = HTMLElement>(id: string): T { return this.panel.querySelector<T>(`#${id}`)!; }
  private open(id: VillageJobId, source: string): void {
    const job = getVillageJob(id); this.returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    this.id = id; this.panel.hidden = false; document.body.classList.add('village-programming'); this.source.value = source;
    this.view = undefined; this.blockError = undefined; this.panel.classList.remove('is-running'); this.el('village-editing').hidden = false;
    this.el('village-title').textContent = job.title; this.el('village-number').textContent = String(VILLAGE_JOB_IDS.indexOf(id) + 1);
    for (const [element, text] of [['village-objective', job.objective], ['village-intro', job.introduction], ['village-hint', job.hint]] as const) setLearningText(this.el(element), text);
    this.el<HTMLDetailsElement>('village-goals').open = true; this.el('village-success').hidden = true; this.library(id);
    this.mode = 'text'; this.el('village-blocks').hidden = true; this.el('village-text').hidden = false; this.setMode(loadProgress().editorMode);
    this.el('village-minimize').focus(); this.layout();
  }
  private key(): string { return `village:${this.id}:hero`; }
  private save(): void { if (this.id) saveProgramDraft(`village:${this.id}`, 'hero', this.source.value); }
  private syncBlocks(): boolean {
    if (!this.blocks || this.mode !== 'blocks' || this.loadingBlocks) return true;
    try {
      const generated = this.blocks.source(); const parsed = compilePlayerProgram(generated);
      if (parsed.error) throw new Error(parsed.error);
      const original = compilePlayerProgram(this.source.value);
      if (original.error || playerNodesSource(original.nodes!) !== playerNodesSource(parsed.nodes!)) this.source.value = generated;
      this.blockError = undefined; this.save();
      return true;
    } catch (error) { this.blockError = error instanceof Error ? error.message : 'Das Blockprogramm ist unvollständig.'; return false; }
    finally { saveProgress({ blockWorkspaces: { ...loadProgress().blockWorkspaces, [this.key()]: this.blocks.save(this.source.value) } }); }
  }
  private setMode(mode: 'blocks' | 'text'): void {
    if (!this.id || this.view?.status === 'running' || this.view?.status === 'paused') return;
    if (this.mode === 'blocks' && !this.syncBlocks()) { this.el('village-message').textContent = this.blockError!; return; }
    if (mode === 'blocks') {
      const parsed = compilePlayerProgram(this.source.value);
      if (parsed.error) { this.el('village-message').textContent = `Wechsel noch nicht möglich: ${parsed.error} Dein Text bleibt erhalten.`; return; }
      this.el('village-blocks').hidden = false; this.el('village-text').hidden = true;
      this.loadingBlocks = true;
      try {
        this.blocks ??= new HeroBlockEditor(this.el('village-blocks'), () => {
          if (this.loadingBlocks || !this.id) return;
          this.syncBlocks(); this.el('village-message').textContent = this.blockError ?? 'Blockprogramm gespeichert. Nur verbundene Befehle werden ausgeführt.';
        });
        this.blocks.load(this.id, this.source.value, loadProgress().blockWorkspaces[this.key()]);
      } catch (error) {
        this.el('village-message').textContent = error instanceof Error ? error.message : 'Blockeditor konnte nicht geöffnet werden.';
        this.el('village-blocks').hidden = true; this.el('village-text').hidden = false; this.mode = 'text'; return;
      } finally { this.loadingBlocks = false; }
    } else { this.blocks?.closeTransientUi(); this.el('village-blocks').hidden = true; this.el('village-text').hidden = false; }
    this.mode = mode; this.el('village-block-help').hidden = mode !== 'blocks';
    this.el('village-mode-blocks').setAttribute('aria-pressed', String(mode === 'blocks'));
    this.el('village-mode-text').setAttribute('aria-pressed', String(mode === 'text'));
    saveProgress({ editorMode: mode }); this.save(); this.layout();
  }
  private command(command: VillageCommand): void {
    if (['run', 'step', 'next-trial'].includes(command) && !this.syncBlocks()) { this.el('village-message').textContent = this.blockError!; return; }
    if (command === 'close') this.syncBlocks();
    this.save();
    if (command === 'run' || command === 'step' || command === 'next-trial') this.el<HTMLDetailsElement>('village-goals').open = false;
    gameEvents.emit('village-command', command, this.source.value); this.layout();
  }
  private layout(): void {
    if (this.panel.hidden) return;
    const rectangle = this.panel.getBoundingClientRect(); const running = this.panel.classList.contains('is-running');
    gameEvents.emit('village-layout', { width: window.innerWidth, height: running ? rectangle.top || window.innerHeight * .7 : window.innerHeight });
    if (!running && this.mode === 'blocks') this.blocks?.resize();
  }
  private render(view: VillageRunView): void {
    if (view.id !== this.id) return; this.view = view;
    const job = getVillageJob(view.id); const executing = view.status === 'running' || view.status === 'paused';
    const changedLayout = this.panel.classList.contains('is-running') !== executing;
    this.panel.classList.toggle('is-running', executing); this.el('village-editing').hidden = executing;
    if (executing) this.blocks?.closeTransientUi();
    this.el('village-current').hidden = !executing;
    this.el('village-current').textContent = `Zeile ${view.line}: ${view.source.split('\n')[view.line - 1]?.trim() ?? 'Programmstart'}`;
    if (changedLayout) this.layout();
    this.el('village-trial').textContent = `Situation ${view.trial}/${job.trials} · ${view.passed} geschafft`;
    const variables = this.el('village-variables'); variables.replaceChildren();
    for (const [key, value] of Object.entries(view.variables)) { const name = document.createElement('dt'); const content = document.createElement('dd'); name.textContent = key; content.textContent = String(value); variables.append(name, content); }
    if (!variables.children.length) variables.textContent = 'Noch keine Variable angelegt.';
    this.el('village-condition').textContent = view.condition ? `${view.condition.text} → ${view.condition.value ? 'wahr' : 'falsch'}` : 'Noch nicht geprüft.';
    this.el('village-progress').textContent = `Schritt ${view.step} · Erledigt ${view.progress}/${view.required} · Getragen: ${view.carried ? ({ flour: 'Mehlsack', water: 'Wassereimer', apple: 'Apfel', book: 'Buch' })[view.carried] : 'nichts'}`;
    this.el('village-message').textContent = view.message;
    this.el<HTMLButtonElement>('village-run').disabled = view.status === 'running' || view.moving;
    this.el<HTMLButtonElement>('village-step').disabled = view.status === 'running' || view.moving || view.status === 'success';
    this.el<HTMLButtonElement>('village-pause').disabled = !executing; this.el('village-pause').textContent = view.status === 'paused' ? 'Weiter' : 'Pause';
    this.el<HTMLButtonElement>('village-stop').disabled = !executing;
    this.el('village-next').hidden = view.status !== 'success' || view.finalSuccess;
    this.el('village-success').hidden = !view.finalSuccess;
    if (view.finalSuccess) setLearningText(this.el('village-reward'), job.reward);
    for (const button of Array.from(this.el('village-commands').querySelectorAll<HTMLButtonElement>('button'))) button.disabled = executing;
    if (changedLayout) this.el(executing ? 'village-stop' : 'village-run').focus();
  }
  private library(id: VillageJobId): void {
    const job = getVillageJob(id); const parent = this.el('village-commands'); parent.replaceChildren();
    const entries: [string, string][] = [[`let ${job.counter} = 0;`, 'Eine Variable anlegen und mit 0 beginnen.'], [id === 'v01-baker' ? `${job.counter} = ${job.counter} + 1;` : `${job.counter}++;`, 'Den Zähler um 1 erhöhen.']];
    if (id !== 'v01-baker') entries.push([`while (${id === 'v03-market' ? 'hero.goodsAvailable' : `${job.counter} < ${id === 'v04-lanterns' ? 'anzahlLaternen' : 'benoetigt'}`}) {\n\n}`, 'Wiederholen, solange die Bedingung wahr ist.']);
    if (job.queries.includes('isApple') || job.queries.includes('lanternOff')) entries.push([`if (hero.${id === 'v03-market' ? 'isApple' : 'lanternOff'}) {\n\n}${id === 'v03-market' ? ' else {\n\n}' : ''}`, 'Die aktuelle Situation prüfen.']);
    for (const station of job.stations) entries.push([`hero.goTo("${station}");`, `Sichtbar zum Ziel „${JOB_STATIONS[station].label}“ gehen; Hindernisse werden umgangen.`]);
    for (const method of job.methods) if (method !== 'goTo') entries.push([`hero.${method}();`, descriptions[method]]);
    for (const query of job.queries) entries.push([`hero.${query}`, descriptions[query]]);
    entries.push(['(0 + 1)', 'Werte zusammenzählen. Ersetze die Zahlen durch passende Werte oder Variablennamen.'], ['(0 < 1)', 'Zwei Werte vergleichen; das Ergebnis ist wahr oder falsch.']);
    const groups = new Map<string, HTMLElement>();
    for (const [syntax, description] of entries) {
      const category = syntax.startsWith('(') ? 'Operatoren' : syntax.startsWith('let ') || syntax.startsWith(job.counter) ? 'Variablen' : syntax.startsWith('while') || syntax.startsWith('if') ? 'Ablauf'
        : syntax.startsWith('hero.goTo') || syntax.startsWith('hero.nextLantern') ? 'Bewegung' : !syntax.endsWith(';') ? 'Wahrnehmung' : 'Arbeit';
      if (!groups.has(category)) {
        const group = document.createElement('details'); group.open = category === 'Variablen';
        const label = document.createElement('summary'); label.textContent = category; group.append(label); parent.append(group); groups.set(category, group);
      }
      const button = document.createElement('button'); button.type = 'button'; button.className = 'village-command';
      const code = document.createElement('code'); code.textContent = syntax; const detail = document.createElement('span'); detail.textContent = description;
      button.append(code, detail); button.addEventListener('click', () => {
        const start = this.source.selectionStart; const end = this.source.selectionEnd;
        this.source.setRangeText(syntax + '\n', start, end, 'end'); this.save(); this.source.focus();
      }); groups.get(category)!.append(button);
    }
  }
}
