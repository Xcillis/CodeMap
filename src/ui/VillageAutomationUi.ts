import { gameEvents } from '../game/events';
import { getVillageJob, JOB_STATIONS, VILLAGE_JOB_IDS, type VillageJobId } from '../gameplay/VillageJobs';
import type { VillageRunView } from '../gameplay/VillageJobSession';
import { saveProgramDraft } from '../gameplay/LocalProgress';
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
  private lastLine = -1;
  private renderedSource = '';
  private view?: VillageRunView;
  private returnFocus?: HTMLElement;
  constructor() {
    this.panel = document.createElement('section'); this.panel.id = 'village-editor'; this.panel.hidden = true;
    this.panel.setAttribute('role', 'region'); this.panel.setAttribute('aria-label', 'Eigene Spielfigur programmieren');
    this.panel.innerHTML = `
      <header class="village-editor-header"><div><p class="eyebrow">DORFAUFTRAG · <span id="village-number"></span>/4</p><h2 id="village-title"></h2></div><button id="village-close" type="button">Zur Spielwelt · Esc</button></header>
      <p class="village-owner">Du programmierst: <strong>Deine Spielfigur · hero</strong></p>
      <section id="village-success" class="village-success" hidden><h3>✓ Auftrag abgeschlossen!</h3><p id="village-reward"></p></section>
      <details id="village-goals" open><summary>Ziele &amp; Einführung</summary><p id="village-objective"></p><p id="village-intro"></p><button id="village-minimize" type="button">Ziele minimieren · Programmieren</button></details>
      <details><summary>Tipps</summary><p id="village-hint"></p></details>
      <div class="village-editor-meta"><strong>JavaScript</strong><span id="village-trial"></span></div>
      <label for="village-source">Dein Programm</label><textarea id="village-source" class="program-source" spellcheck="false" autocapitalize="off" autocorrect="off" maxlength="8000" aria-describedby="village-message"></textarea>
      <pre id="village-execution" aria-label="Aktuell ausgeführter Programmcode" hidden></pre>
      <div class="village-debug"><div><strong>Variablen</strong><dl id="village-variables"></dl></div><div><strong>Aktuelle Bedingung</strong><p id="village-condition">Noch nicht geprüft.</p></div></div>
      <p id="village-progress"></p><p id="village-message" role="status"></p>
      <details id="village-library"><summary>Befehlsbibliothek · Zum Einfügen antippen</summary><div id="village-commands"></div></details>
      <footer class="village-controls"><button id="village-run" type="button">Programm ausführen</button><button id="village-step" type="button">Nächster Schritt</button><button id="village-pause" type="button">Pause</button><button id="village-stop" type="button">Stopp</button><button id="village-reset" type="button">Zurücksetzen</button><button id="village-next" type="button" hidden>Nächste Situation prüfen</button></footer>`;
    (document.getElementById('app') ?? document.body).append(this.panel);
    this.source = this.el<HTMLTextAreaElement>('village-source');
    for (const [id, command] of [['village-run', 'run'], ['village-step', 'step'], ['village-stop', 'stop'], ['village-reset', 'reset'], ['village-close', 'close'], ['village-next', 'next-trial']] as const) this.el(id).addEventListener('click', () => this.command(command));
    this.el('village-pause').addEventListener('click', () => this.command(this.view?.status === 'paused' ? 'resume' : 'pause'));
    this.el('village-minimize').addEventListener('click', () => { this.el<HTMLDetailsElement>('village-goals').open = false; this.source.focus(); this.layout(); });
    this.source.addEventListener('input', () => this.save());
    this.panel.addEventListener('toggle', () => this.layout(), true);
    gameEvents.on('village-job-opened', (id: VillageJobId, source: string) => this.open(id, source));
    gameEvents.on('village-updated', (view: VillageRunView) => this.render(view));
    gameEvents.on('village-job-closed', () => { this.panel.hidden = true; document.body.classList.remove('village-programming'); this.returnFocus?.focus(); this.id = undefined; });
    window.addEventListener('resize', () => this.layout());
    document.addEventListener('keydown', (event) => {
      if (this.panel.hidden) return;
      if (event.key === 'Escape') { event.preventDefault(); this.command('close'); }
      if (event.key === 'Tab') {
        const controls = Array.from(this.panel.querySelectorAll<HTMLElement>('button:not(:disabled), textarea:not([hidden]), summary'))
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
    this.el('village-title').textContent = job.title; this.el('village-number').textContent = String(VILLAGE_JOB_IDS.indexOf(id) + 1);
    for (const [element, text] of [['village-objective', job.objective], ['village-intro', job.introduction], ['village-hint', job.hint]] as const) setLearningText(this.el(element), text);
    this.el<HTMLDetailsElement>('village-goals').open = true; this.el('village-success').hidden = true; this.library(id);
    this.el('village-minimize').focus(); this.layout();
  }
  private save(): void { if (this.id) saveProgramDraft(`village:${this.id}`, 'hero', this.source.value); }
  private command(command: VillageCommand): void {
    this.save();
    if (command === 'run' || command === 'step' || command === 'next-trial') this.el<HTMLDetailsElement>('village-goals').open = false;
    gameEvents.emit('village-command', command, this.source.value); this.layout();
  }
  private layout(): void {
    if (this.panel.hidden) return;
    const rectangle = this.panel.getBoundingClientRect(); const desktop = window.innerWidth >= 1000;
    gameEvents.emit('village-layout', { width: desktop ? rectangle.left || window.innerWidth * .52 : window.innerWidth, height: desktop ? window.innerHeight : rectangle.top || window.innerHeight * .45 });
  }
  private render(view: VillageRunView): void {
    if (view.id !== this.id) return; this.view = view;
    const job = getVillageJob(view.id); const executing = view.status === 'running' || view.status === 'paused';
    this.source.hidden = executing; this.source.readOnly = executing;
    const code = this.el('village-execution'); code.hidden = !executing;
    if (executing) {
      if (this.renderedSource !== view.source) {
        code.replaceChildren(); this.renderedSource = view.source; this.lastLine = -1;
        for (const [index, text] of view.source.split('\n').entries()) { const line = document.createElement('span'); line.dataset.line = String(index + 1); line.textContent = `${String(index + 1).padStart(2)}  ${text}\n`; code.append(line); }
      }
      if (this.lastLine !== view.line) {
        code.querySelector('.current-line')?.classList.remove('current-line');
        const current = code.querySelector<HTMLElement>(`[data-line="${view.line}"]`); current?.classList.add('current-line');
        if (current) code.scrollTop = Math.max(0, current.offsetTop - code.offsetTop - code.clientHeight / 2);
        this.lastLine = view.line;
      }
    }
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
  }
  private library(id: VillageJobId): void {
    const job = getVillageJob(id); const parent = this.el('village-commands'); parent.replaceChildren();
    const entries: [string, string][] = [[`let ${job.counter} = 0;`, 'Eine Variable anlegen und mit 0 beginnen.'], [id === 'v01-baker' ? `${job.counter} = ${job.counter} + 1;` : `${job.counter}++;`, 'Den Zähler um 1 erhöhen.']];
    if (id !== 'v01-baker') entries.push([`while (${id === 'v03-market' ? 'hero.goodsAvailable' : `${job.counter} < ${id === 'v04-lanterns' ? 'anzahlLaternen' : 'benoetigt'}`}) {\n\n}`, 'Wiederholen, solange die Bedingung wahr ist.']);
    if (job.queries.includes('isApple') || job.queries.includes('lanternOff')) entries.push([`if (hero.${id === 'v03-market' ? 'isApple' : 'lanternOff'}) {\n\n}${id === 'v03-market' ? ' else {\n\n}' : ''}`, 'Die aktuelle Situation prüfen.']);
    for (const station of job.stations) entries.push([`hero.goTo("${station}");`, `Sichtbar zum Ziel „${JOB_STATIONS[station].label}“ gehen; Hindernisse werden umgangen.`]);
    for (const method of job.methods) if (method !== 'goTo') entries.push([`hero.${method}();`, descriptions[method]]);
    for (const query of job.queries) entries.push([`hero.${query}`, descriptions[query]]);
    for (const [syntax, description] of entries) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'village-command';
      const code = document.createElement('code'); code.textContent = syntax; const detail = document.createElement('span'); detail.textContent = description;
      button.append(code, detail); button.addEventListener('click', () => {
        const start = this.source.selectionStart; const end = this.source.selectionEnd;
        this.source.setRangeText(syntax + '\n', start, end, 'end'); this.save(); this.source.focus();
      }); parent.append(button);
    }
  }
}
