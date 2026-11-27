// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../game/events', async () => { const { EventEmitter } = await import('node:events'); return { gameEvents: new EventEmitter() }; });
import { gameEvents } from '../game/events';
import { VillageAutomationUi } from './VillageAutomationUi';
import { loadProgress, saveProgress, saveProgramDraft } from '../gameplay/LocalProgress';
import type { VillageRunView } from '../gameplay/VillageJobSession';
const blocks = vi.hoisted(() => ({ source: '', change: () => {}, loads: [] as string[] }));
vi.mock('./HeroBlockEditor', () => ({ HeroBlockEditor: class {
  constructor(_host: HTMLElement, onChange: () => void) { blocks.change = onChange; }
  load(_id: string, source: string) { blocks.source = source; blocks.loads.push(source); }
  source() { return blocks.source; }
  save() { return JSON.stringify({ draft: blocks.source }); }
  resize() {} closeTransientUi() {} destroy() {} clearHighlight() {} showLine() { return true; }
} }));

let handlers: [EventTarget, string, EventListenerOrEventListenerObject][];
beforeEach(() => {
  document.body.innerHTML = '<main id="app"></main>'; document.body.className = ''; localStorage.clear(); handlers = [];
  const documentAdd = document.addEventListener.bind(document); const windowAdd = window.addEventListener.bind(window);
  vi.spyOn(document, 'addEventListener').mockImplementation((name, callback, options) => { handlers.push([document, name, callback]); documentAdd(name, callback, options); });
  vi.spyOn(window, 'addEventListener').mockImplementation((name, callback, options) => { handlers.push([window, name, callback]); windowAdd(name, callback, options); });
  saveProgress({ editorMode: 'text' }); blocks.source = ''; blocks.loads = [];
  new VillageAutomationUi();
});
afterEach(() => { for (const [target, name, callback] of handlers) target.removeEventListener(name, callback); gameEvents.removeAllListeners(); vi.restoreAllMocks(); });
const source = () => document.getElementById('village-source') as HTMLTextAreaElement;
const click = (id: string) => document.getElementById(id)!.click();
const view = (change: Partial<VillageRunView> = {}): VillageRunView => ({ id: 'v01-baker', source: 'let geliefert = 0;\nhero.goTo("lager");', status: 'idle', message: 'Bereit', line: 0, step: 0, variables: {}, progress: 0, required: 2, trial: 1, passed: 0, finalSuccess: false, moving: false, ...change });

describe('Editor der Spielfigur', () => {
  it('zeigt Fehler oberhalb des Editors, führt zur Textzeile und löscht veraltete Hinweise beim Bearbeiten', () => {
    const code = 'let kontrolliert = 0;\nif (hero.lanternOff) {}';
    gameEvents.emit('village-job-opened', 'v04-lanterns', code);
    const failure = view({ id: 'v04-lanterns', source: code, status: 'error', line: 2,
      message: 'Zeile 2: Gehe zuerst zur nächsten Laterne, bevor du ihren Zustand prüfst.' });
    gameEvents.emit('village-updated', failure);
    const panel = document.getElementById('village-failure')!;
    expect(panel.hidden).toBe(false); expect(panel.getAttribute('role')).toBe('alert');
    expect(panel.textContent).toContain('vor „Laterne ist aus?“');
    expect(panel.nextElementSibling?.id).toBe('village-editing');
    expect(document.activeElement).toBe(panel);
    panel.querySelector('button')!.click();
    expect(document.activeElement).toBe(source());
    expect(source().value.slice(source().selectionStart, source().selectionEnd)).toBe('if (hero.lanternOff) {}');
    // Repeated publications do not steal focus from the code.
    gameEvents.emit('village-updated', failure); expect(document.activeElement).toBe(source());
    source().dispatchEvent(new Event('input')); expect(panel.hidden).toBe(true);
    gameEvents.emit('village-updated', { ...failure, status: 'success' }); expect(panel.hidden).toBe(true);
  });
  it('zeigt auch unvollständige Ziele und Syntaxfehler direkt vor dem Arbeitsbereich', () => {
    gameEvents.emit('village-job-opened', 'v01-baker', 'let geliefert = 0;');
    gameEvents.emit('village-updated', view({ status: 'incomplete', message: 'Programm beendet. 0/2 Mehlsäcke abgeliefert.', feedback: {
      cause: '0/2 Mehlsäcke abgeliefert.', hint: 'Liefere zuerst einen Mehlsack ab.',
    } }));
    expect(document.getElementById('village-failure')?.textContent).toContain('Nächster Schritt: Liefere');
    expect(document.querySelector<HTMLButtonElement>('#village-failure button')?.hidden).toBe(true);
    source().value = 'while ('; click('village-mode-blocks');
    expect(document.getElementById('village-failure')?.hidden).toBe(false);
    expect(document.getElementById('village-failure')?.textContent).toContain('Wechsel noch nicht möglich');
  });
  it('entfernt einen behobenen Blockfehler auch bei Rückkehr zum unveränderten ursprünglichen Programm', () => {
    gameEvents.emit('village-job-opened', 'v01-baker', 'let geliefert = 0;'); click('village-mode-blocks');
    blocks.source = 'while ('; blocks.change(); click('village-run');
    expect(document.getElementById('village-failure')?.hidden).toBe(false);
    blocks.source = 'let geliefert = 0;'; blocks.change();
    expect(document.getElementById('village-failure')?.hidden).toBe(true);
  });
  it('zeigt Ziele zuerst, bezeichnet hero eindeutig und bewahrt getrennte Entwürfe im bestehenden Speicher', () => {
    saveProgramDraft('q07-moosling', 'moosling', 'moosling.vineStrike();');
    gameEvents.emit('village-job-opened', 'v01-baker', 'let geliefert = 0;');
    expect(document.getElementById('village-goals')).toHaveProperty('open', true);
    expect(document.querySelector('.village-owner')?.textContent).toContain('Deine Spielfigur · hero');
    source().value += '\ngeliefert++;'; source().dispatchEvent(new Event('input'));
    expect(loadProgress().programs['village:v01-baker:hero']).toContain('geliefert++;');
    expect(loadProgress().programs['q07-moosling:moosling']).toBe('moosling.vineStrike();');
    const command = vi.fn(); gameEvents.on('village-command', command); click('village-step');
    expect(command).toHaveBeenCalledWith('step', source().value); expect(document.getElementById('village-goals')).toHaveProperty('open', false);
  });
  it('zeigt Codezeile, Variablen, Bedingung und transportierte Gegenstände ohne die Spielwelt zu ersetzen', () => {
    gameEvents.emit('village-job-opened', 'v01-baker', view().source);
    gameEvents.emit('village-updated', view({ status: 'paused', line: 2, step: 3, variables: { geliefert: 1 }, condition: { text: 'geliefert < benoetigt', value: true }, carried: 'flour', progress: 1 }));
    expect(document.getElementById('village-current')?.textContent).toContain('Zeile 2: hero.goTo');
    expect(document.getElementById('village-editing')?.hidden).toBe(true);
    expect(document.getElementById('village-editor')?.classList.contains('is-running')).toBe(true);
    expect(document.getElementById('village-variables')?.textContent).toContain('geliefert1');
    expect(document.getElementById('village-condition')?.textContent).toContain('wahr');
    expect(document.getElementById('village-progress')?.textContent).toContain('Mehlsack');
    expect(document.getElementById('village-pause')?.textContent).toBe('Weiter');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    gameEvents.emit('village-job-closed'); expect(document.getElementById('village-editor')?.hidden).toBe(true);
    expect(document.body.classList.contains('village-programming')).toBe(false);
  });
  it('wechselt zwischen Text und Blöcken, behält Kommentare und speichert Blockentwürfe getrennt', () => {
    const original = '// Mein Transport\nlet geliefert = 0;';
    gameEvents.emit('village-job-opened', 'v01-baker', original);
    click('village-mode-blocks'); expect(blocks.loads).toContain(original);
    blocks.source = 'let geliefert = 0;'; blocks.change();
    click('village-mode-text'); expect(source().value).toBe(original);
    expect(loadProgress().blockWorkspaces['village:v01-baker:hero']).toBeDefined();
    click('village-mode-blocks'); blocks.source = 'let geliefert = 0; geliefert += 1;'; blocks.change();
    click('village-mode-text'); expect(source().value).toContain('geliefert += 1;');
    source().value = 'while ('; click('village-mode-blocks');
    expect(document.getElementById('village-text')?.hidden).toBe(false); expect(source().value).toBe('while (');
    expect(document.getElementById('village-message')?.textContent).toContain('Wechsel noch nicht möglich');
  });
  it.each(['success', 'error', 'incomplete', 'stopped', 'idle'] as const)('blendet bei %s die große Programmierumgebung wieder ein', (status) => {
    gameEvents.emit('village-job-opened', 'v01-baker', view().source);
    const sizes = vi.fn(); gameEvents.on('village-layout', sizes);
    gameEvents.emit('village-updated', view({ status: 'running' }));
    expect(document.getElementById('village-editing')?.hidden).toBe(true);
    expect(document.getElementById('village-stop')?.hidden).toBe(false);
    gameEvents.emit('village-updated', view({ status }));
    expect(document.getElementById('village-editing')?.hidden).toBe(false);
    expect(document.getElementById('village-editor')?.classList.contains('is-running')).toBe(false);
    expect(sizes).toHaveBeenLastCalledWith({ width: window.innerWidth, height: window.innerHeight });
  });
  it('bleibt beim automatischen Situationswechsel in der Weltansicht und bietet Pause und Stopp', () => {
    gameEvents.emit('village-job-opened', 'v01-baker', view().source);
    gameEvents.emit('village-updated', view({ status: 'success', transitioning: true, passed: 1, message: '✓ Situation 1/3 geschafft. Die nächste Situation startet automatisch.' }));
    expect(document.getElementById('village-editing')?.hidden).toBe(true);
    expect(document.getElementById('village-message')?.textContent).toContain('startet automatisch');
    expect(document.getElementById('village-pause')).toHaveProperty('disabled', false);
    expect(document.getElementById('village-stop')).toHaveProperty('disabled', false);
    expect(document.getElementById('village-next')).toBeNull();
    const command = vi.fn(); gameEvents.on('village-command', command);
    gameEvents.emit('village-updated', view({ status: 'success', transitioning: true, transitionPaused: true }));
    click('village-pause'); expect(command).toHaveBeenCalledWith('resume', source().value);
  });
  it('fügt erlaubte Befehle durch Tastatur- oder Touch-Klick ein und bestätigt erst den vollständigen Nachweis', () => {
    gameEvents.emit('village-job-opened', 'v01-baker', '');
    const pickup = Array.from(document.querySelectorAll<HTMLButtonElement>('.village-command')).find((button) => button.textContent?.includes('hero.pickUpFlour()'))!;
    pickup.click(); expect(source().value).toContain('hero.pickUpFlour();');
    expect(document.getElementById('village-commands')?.textContent).not.toContain('hero.lightLantern()');
    gameEvents.emit('village-updated', view({ status: 'success', passed: 1, finalSuccess: false }));
    expect(document.getElementById('village-success')?.hidden).toBe(true);
    gameEvents.emit('village-updated', view({ status: 'success', passed: 1, finalSuccess: true }));
    expect(document.getElementById('village-success')?.hidden).toBe(false); expect(document.getElementById('village-reward')?.textContent).toContain('Dorfhelfer');
  });
});
