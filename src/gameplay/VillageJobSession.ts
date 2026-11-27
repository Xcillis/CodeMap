import { compilePlayerProgram, type HeroQuery, type PlayerValue } from '../programming/PlayerProgram';
import { PlayerRunner, type PlayerStep } from '../programming/PlayerRunner';
import { getVillageJob, JOB_STATIONS, jobScenario, lanternApproach, type JobStation, type VillageJobId } from './VillageJobs';
import type { MapPoint } from './VillagePlaces';
import { programFeedback, type ProgramFeedback } from '../programming/ProgramFeedback';

export type JobStatus = 'idle' | 'running' | 'paused' | 'stopped' | 'error' | 'incomplete' | 'success';
export type CarriedItem = 'flour' | 'water' | 'apple' | 'book';
export interface VillageRunView {
  id: VillageJobId; source: string; status: JobStatus; message: string; line: number; step: number;
  variables: Record<string, PlayerValue>; condition?: { text: string; value: boolean };
  carried?: CarriedItem; progress: number; required: number; trial: number; passed: number; finalSuccess: boolean; moving: boolean;
  transitioning?: boolean; transitionPaused?: boolean;
  feedback?: ProgramFeedback;
}
export class VillageJobSession {
  readonly job;
  readonly scenario;
  status: JobStatus = 'idle';
  message = 'Lies das Ziel und ergänze dein Programm.';
  carried?: CarriedItem;
  delivered = 0;
  visited: number[] = [];
  lit: boolean[];
  sorted = { apple: 0, book: 0 };
  steps = 0;
  current?: PlayerStep;
  feedback?: ProgramFeedback;
  private pending?: Extract<PlayerStep, { kind: 'action' }>;
  private runner?: PlayerRunner;
  private selectedLantern?: number;
  private counted = -1;
  constructor(readonly id: VillageJobId, readonly trial = 0) {
    this.job = getVillageJob(id); this.scenario = structuredClone(jobScenario(trial)); this.lit = [...this.scenario.lit];
  }
  get variables(): Record<string, PlayerValue> { return this.runner?.variables ?? {}; }
  get required(): number { return this.id === 'v01-baker' ? 2 : this.id === 'v02-garden' ? this.scenario.water : this.id === 'v03-market' ? this.scenario.goods.length : this.scenario.lanternOrder.length; }
  get progress(): number { return this.id === 'v04-lanterns' ? this.visited.length : this.delivered; }
  get waitingForAction(): boolean { return Boolean(this.pending); }
  start(source: string): boolean {
    this.reset();
    const parsed = compilePlayerProgram(source);
    if (parsed.error || !parsed.nodes?.length) { this.fail(parsed.error ?? 'Das Programm ist leer. Ergänze zuerst Befehle.'); return false; }
    this.runner = new PlayerRunner(parsed.nodes, (name) => this.query(name)); this.status = 'running'; this.message = 'Deine Spielfigur führt das Programm aus.'; return true;
  }
  reset(): void {
    this.runner?.stop(); this.runner = undefined; this.pending = undefined; this.current = undefined;
    this.feedback = undefined;
    this.carried = undefined; this.delivered = 0; this.visited = []; this.selectedLantern = undefined;
    this.lit = [...this.scenario.lit]; this.sorted = { apple: 0, book: 0 }; this.counted = -1; this.steps = 0;
    this.status = 'idle'; this.message = 'Auftrag zurückgesetzt. Dein Programm bleibt erhalten.';
  }
  stop(): void { this.runner?.stop(); this.pending = undefined; this.status = 'stopped'; this.message = 'Gestoppt. Du kannst zurücksetzen oder das Programm neu starten.'; }
  pause(): void { if (this.status === 'running') { this.status = 'paused'; this.message = 'Pausiert. Bewegung und Programm warten.'; } }
  resume(): void { if (this.status === 'paused') { this.status = 'running'; this.message = 'Programm läuft weiter.'; } }
  fail(message: string, line = this.current?.line): void {
    this.runner?.stop(); this.pending = undefined; this.status = 'error'; this.message = message;
    this.feedback = programFeedback(message, line);
  }
  next(): PlayerStep | undefined {
    if (!this.runner || this.pending || !['running', 'paused'].includes(this.status)) return;
    const step = this.runner.next();
    if (!step) { if (this.runner.error) this.fail(this.runner.error, this.runner.errorLine); else this.finish(); return; }
    this.current = step; this.steps++;
    if (step.kind === 'action') {
      if (!this.job.methods.includes(step.method)) { this.fail(`Zeile ${step.line}: hero.${step.method} ist für diesen Auftrag nicht freigegeben.`); return; }
      this.pending = step; this.message = `Zeile ${step.line}: hero.${step.method} wird ausgeführt.`;
    } else if (step.kind === 'variable') {
      this.message = `${step.name} = ${String(step.value)}`;
      if (step.name === this.job.counter && step.value === this.progress && step.value === this.counted + 1) this.counted++;
    } else this.message = `${step.text} → ${step.value ? 'wahr' : 'falsch'}`;
    return step;
  }
  movementTarget(): MapPoint | undefined {
    if (this.pending?.method === 'goTo') {
      const name = this.pending.args[0];
      if (typeof name !== 'string' || !this.job.stations.some((station) => station === name)) throw new Error('Unbekanntes Ziel für diesen Auftrag. Nutze die Ortsnamen aus der Bibliothek.');
      return JOB_STATIONS[name as JobStation];
    }
    if (this.pending?.method === 'nextLantern') {
      const index = this.scenario.lanternOrder[this.visited.length];
      if (index === undefined) throw new Error('Alle Laternen wurden bereits kontrolliert. Prüfe deine Abbruchbedingung und erhöhe kontrolliert.');
      return lanternApproach(index);
    }
  }
  completeAction(position: MapPoint): void {
    const action = this.pending; if (!action) return;
    try {
      const target = this.movementTarget();
      if (target && Math.hypot(position.x - target.x, position.y - target.y) > 18) throw new Error('Die Figur hat ihr Ziel noch nicht erreicht.');
      const at = (station: JobStation) => {
        const point = JOB_STATIONS[station];
        if (Math.hypot(position.x - point.x, position.y - point.y) > 50) throw new Error(`Gehe zuerst mit hero.goTo("${station}") zum ${point.label}.`);
      };
      const empty = () => { if (this.carried) throw new Error('Du trägst schon etwas. Liefere es zuerst ab.'); };
      if (action.method === 'pickUpFlour') { at('lager'); empty(); if (this.delivered >= 2) throw new Error('Alle Mehlsäcke sind bereits geliefert.'); this.carried = 'flour'; }
      if (action.method === 'deliverFlour') { at('baeckerei'); this.requireCarry('flour'); this.delivered++; this.carried = undefined; }
      if (action.method === 'fillBucket') { at('brunnen'); empty(); this.carried = 'water'; }
      if (action.method === 'waterGarden') { at('garten'); this.requireCarry('water'); if (this.delivered >= this.required) throw new Error('Der Garten hat genug Wasser. Prüfe die Abbruchbedingung.'); this.delivered++; this.carried = undefined; }
      if (action.method === 'takeGoods') { at('markt'); empty(); const item = this.scenario.goods[this.delivered]; if (!item) throw new Error('Am Markt liegen keine Waren mehr.'); this.carried = item; }
      if (action.method === 'storeFruit' || action.method === 'storeOther') {
        const fruit = action.method === 'storeFruit'; at(fruit ? 'obstlager' : 'warenlager'); this.requireCarry(fruit ? 'apple' : 'book');
        this.sorted[fruit ? 'apple' : 'book']++; this.delivered++; this.carried = undefined;
      }
      if (action.method === 'nextLantern') { this.selectedLantern = this.scenario.lanternOrder[this.visited.length]; this.visited.push(this.selectedLantern); }
      if (action.method === 'lightLantern') {
        if (this.selectedLantern === undefined) throw new Error('Gehe zuerst mit hero.nextLantern() zur nächsten Laterne.');
        const point = lanternApproach(this.selectedLantern);
        if (Math.hypot(point.x - position.x, point.y - position.y) > 50) throw new Error('Du stehst nicht an der gewählten Laterne.');
        if (this.lit[this.selectedLantern]) throw new Error('Diese Laterne brennt bereits. Prüfe hero.lanternOff, bevor du sie anzündest.');
        this.lit[this.selectedLantern] = true;
      }
      this.pending = undefined; this.message = `hero.${action.method} erfolgreich · ${this.progress}/${this.required}`;
    } catch (error) { this.fail(`Zeile ${action.line}: ${error instanceof Error ? error.message : 'Aktion fehlgeschlagen.'}`); }
  }
  private requireCarry(item: CarriedItem): void { if (this.carried !== item) throw new Error(`Du trägst ${this.carried ?? 'noch nichts'}. Diese Ablage erwartet ${item === 'apple' ? 'einen Apfel' : item === 'book' ? 'ein Buch' : item === 'water' ? 'Wasser' : 'einen Mehlsack'}.`); }
  private query(name: HeroQuery): PlayerValue {
    if (!this.job.queries.includes(name)) throw new Error(`hero.${name} ist in diesem Auftrag nicht freigegeben.`);
    if (name === 'waterNeeded') return this.scenario.water;
    if (name === 'goodsAvailable') return this.delivered < this.scenario.goods.length;
    if (name === 'isApple') { if (this.carried !== 'apple' && this.carried !== 'book') throw new Error('Nimm zuerst eine Ware auf, bevor du ihre Art prüfst.'); return this.carried === 'apple'; }
    if (name === 'lanternCount') return this.scenario.lanternOrder.length;
    if (this.selectedLantern === undefined) throw new Error('Gehe zuerst zur nächsten Laterne, bevor du ihren Zustand prüfst.');
    return !this.lit[this.selectedLantern];
  }
  private finish(): void {
    const metrics = this.runner!.metrics;
    if (this.progress !== this.required || this.carried || (this.id === 'v04-lanterns' && this.scenario.lanternOrder.some((i) => !this.lit[i]))) {
      this.status = 'incomplete';
      this.message = this.id === 'v04-lanterns'
        ? `Programm beendet. ${this.visited.length}/${this.required} Laternen aufgesucht, ${this.scenario.lanternOrder.filter((i) => !this.lit[i]).length} noch aus.`
        : `Programm beendet. ${this.progress}/${this.required} ${this.id === 'v02-garden' ? 'Eimer im Garten ausgegossen' : this.id === 'v03-market' ? 'Waren richtig abgelegt' : 'Mehlsäcke abgeliefert'}.${this.carried ? ' Du trägst noch etwas; die Ablage fehlt.' : ''}`;
      this.feedback = programFeedback(this.message, undefined, this.id === 'v04-lanterns'
        ? 'Suche in jedem Durchlauf zuerst die nächste Laterne auf. Prüfe dann ihren Zustand, zünde sie bei Bedarf an und erhöhe erst danach kontrolliert.'
        : `Prüfe die vollständige Folge aus Aufnehmen und Abliefern. Erhöhe ${this.job.counter} erst nach einer echten Ablage. Der Zähler allein erledigt keine Arbeit.`);
    } else if (this.counted !== this.required || this.variables[this.job.counter] !== this.required) {
      this.status = 'incomplete'; this.message = `Die Arbeit ist erledigt. Dein Zähler ${this.job.counter} steht auf ${String(this.variables[this.job.counter] ?? 'nicht angelegt')}; erwartet: ${this.required}. ${Math.max(0, this.counted)}/${this.required} Erhöhungen nach echter Lieferung oder Kontrolle erkannt. Beginne bei 0 und erhöhe den Zähler nach jeder Arbeit um 1.`;
    } else if (this.id !== 'v01-baker' && (metrics.whileTrue < this.required || !metrics.whileFalse)) {
      this.status = 'incomplete'; this.message = 'Nutze eine while-Schleife, deren Bedingung am Ende falsch wird. Eine feste Anzahl einzelner Transportfolgen reicht hier nicht.';
    } else if (['v03-market', 'v04-lanterns'].includes(this.id) && (!metrics.ifTrue || !metrics.ifFalse)) {
      this.status = 'incomplete'; this.message = 'Prüfe die aktuelle Situation mit if innerhalb der Schleife. Es gibt in dieser Situation beide Antworten.';
    } else { this.status = 'success'; this.message = 'Situation geschafft! Die sichtbare Arbeit und dein Zähler stimmen überein.'; }
    if (this.status === 'incomplete' && !this.feedback) this.feedback = programFeedback(this.message, undefined, this.message.includes('Zähler')
      ? `Lege ${this.job.counter} vor der Schleife mit 0 an. Setze „ändere ${this.job.counter} um 1“ nach jeder Lieferung oder Kontrolle in den Schleifenrumpf.`
      : this.message.includes('while') ? 'Nutze „solange“ mit einer Bedingung, die sich durch deine Arbeit oder den Zähler verändert. Prüfe sie auch nach dem letzten Durchlauf.'
      : 'Prüfe den Zustand nach jedem Aufnehmen beziehungsweise Aufsuchen neu. Verwende dafür falls innerhalb der solange-Schleife.');
  }
}
