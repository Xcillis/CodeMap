// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../game/events', async () => { const { EventEmitter } = await import('node:events'); return { gameEvents: new EventEmitter() }; });
import { gameEvents } from '../game/events';
import { VillageAutomationUi } from './VillageAutomationUi';
import { loadProgress, saveProgramDraft } from '../gameplay/LocalProgress';
import type { VillageRunView } from '../gameplay/VillageJobSession';

let handlers: [EventTarget, string, EventListenerOrEventListenerObject][];
beforeEach(() => {
  document.body.innerHTML = '<main id="app"></main>'; document.body.className = ''; localStorage.clear(); handlers = [];
  const documentAdd = document.addEventListener.bind(document); const windowAdd = window.addEventListener.bind(window);
  vi.spyOn(document, 'addEventListener').mockImplementation((name, callback, options) => { handlers.push([document, name, callback]); documentAdd(name, callback, options); });
  vi.spyOn(window, 'addEventListener').mockImplementation((name, callback, options) => { handlers.push([window, name, callback]); windowAdd(name, callback, options); });
  new VillageAutomationUi();
});
afterEach(() => { for (const [target, name, callback] of handlers) target.removeEventListener(name, callback); gameEvents.removeAllListeners(); vi.restoreAllMocks(); });
const source = () => document.getElementById('village-source') as HTMLTextAreaElement;
const click = (id: string) => document.getElementById(id)!.click();
const view = (change: Partial<VillageRunView> = {}): VillageRunView => ({ id: 'v01-baker', source: 'let geliefert = 0;\nhero.goTo("lager");', status: 'idle', message: 'Bereit', line: 0, step: 0, variables: {}, progress: 0, required: 2, trial: 1, passed: 0, finalSuccess: false, moving: false, ...change });

describe('Editor der Spielfigur', () => {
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
    expect(document.querySelector('.current-line')?.textContent).toContain('hero.goTo');
    expect(document.getElementById('village-variables')?.textContent).toContain('geliefert1');
    expect(document.getElementById('village-condition')?.textContent).toContain('wahr');
    expect(document.getElementById('village-progress')?.textContent).toContain('Mehlsack');
    expect(document.getElementById('village-pause')?.textContent).toBe('Weiter');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    gameEvents.emit('village-job-closed'); expect(document.getElementById('village-editor')?.hidden).toBe(true);
    expect(document.body.classList.contains('village-programming')).toBe(false);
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
