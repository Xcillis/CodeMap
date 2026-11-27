import { describe, expect, it } from 'vitest';
import { VillageJobSession } from './VillageJobSession';
import { VILLAGE_JOB_IDS, getVillageJob, type VillageJobId } from './VillageJobs';
import { VILLAGE_SOLUTIONS } from '../test/villageSolutions';

function complete(id: VillageJobId, source = VILLAGE_SOLUTIONS[id], trial = 0) {
  const session = new VillageJobSession(id, trial); session.start(source); let point = { x: 640, y: 1370 };
  for (let index = 0; index < 1200 && session.status === 'running'; index++) {
    const step = session.next();
    if (step?.kind === 'action') {
      try { point = session.movementTarget() ?? point; session.completeAction(point); }
      catch (error) { session.fail(String(error)); }
    }
  }
  return session;
}
describe('Vier Dorfaufträge mit realen Aktionsbestätigungen', () => {
  it('erklärt das Laternenbeispiel an der fehlerhaften if-Zeile statt an der äußeren Schleife', () => {
    const source = `let kontrolliert = 0;
let anzahlLaternen = hero.lanternCount;
while (kontrolliert < anzahlLaternen) {
  if (hero.lanternOff) {
    hero.lightLantern();
  } else {
    hero.nextLantern();
  }
  kontrolliert += 1;
}`;
    const session = complete('v04-lanterns', source);
    expect(session.status).toBe('error'); expect(session.visited).toEqual([]);
    expect(session.message).toMatch(/^Zeile 4: Gehe zuerst/);
    expect(session.message.match(/Zeile/g)).toHaveLength(1);
    expect(session.feedback).toMatchObject({ line: 4 });
    expect(session.feedback?.hint).toContain('vor „Laterne ist aus?“');
    expect(session.feedback?.hint).toContain('sonst-Teil');
    const corrected = complete('v04-lanterns'); expect(corrected.status).toBe('success'); expect(corrected.feedback).toBeUndefined();
    session.reset(); expect(session.feedback).toBeUndefined();
  });
  it('unterscheidet aufgesuchte Laternen von noch erloschenen Laternen', () => {
    const session = complete('v04-lanterns', `let kontrolliert = 0;
while (kontrolliert < hero.lanternCount) {
 hero.nextLantern();
 kontrolliert++;
}`);
    expect(session.status).toBe('incomplete');
    expect(session.feedback?.cause).toContain('3/3 Laternen aufgesucht, 2 noch aus');
    expect(session.feedback?.hint).toContain('zünde sie bei Bedarf an');
    expect(session.feedback?.line).toBeUndefined();
  });
  it('erklärt eine Ablage am falschen Ort und nennt die betroffene Aktionszeile', () => {
    const session = complete('v03-market', VILLAGE_SOLUTIONS['v03-market'].replace('hero.goTo("obstlager")', 'hero.goTo("markt")'));
    expect(session.status).toBe('error'); expect(session.feedback?.line).toBe(7);
    expect(session.feedback?.cause).toContain('obstlager'); expect(session.feedback?.hint).toContain('direkt vor die Ablage');
  });
  it.each(VILLAGE_JOB_IDS)('besteht %s in allen veränderlichen Situationen', (id) => {
    for (let trial = 0; trial < getVillageJob(id).trials; trial++) {
      const session = complete(id, VILLAGE_SOLUTIONS[id], trial);
      expect(session.status, session.message).toBe('success'); expect(session.variables[session.job.counter]).toBe(session.required);
    }
  });
  it('wartet mit Lieferung und Folgebefehlen, bis Bewegung bestätigt ist', () => {
    const session = new VillageJobSession('v01-baker'); session.start(VILLAGE_SOLUTIONS['v01-baker']);
    session.next(); session.next(); expect(session.waitingForAction).toBe(true); expect(session.next()).toBeUndefined();
    expect(session.delivered).toBe(0); expect(session.carried).toBeUndefined();
    session.completeAction({ x: 0, y: 0 }); expect(session.status).toBe('error'); expect(session.message).toContain('noch nicht erreicht');
  });
  it('unterscheidet echte Arbeit von einem nur passend gesetzten Zähler', () => {
    const noWork = complete('v01-baker', 'let geliefert = 2;'); expect(noWork.status).toBe('incomplete'); expect(noWork.delivered).toBe(0);
    const noCounter = complete('v01-baker', VILLAGE_SOLUTIONS['v01-baker'].replaceAll('geliefert = geliefert + 1;', ''));
    expect(noCounter.delivered).toBe(2); expect(noCounter.status).toBe('incomplete'); expect(noCounter.message).toContain('Zähler');
  });
  it('akzeptiert keine fest auf drei Eimer zugeschnittene Lösung als allgemeinen Nachweis', () => {
    const hardcoded = VILLAGE_SOLUTIONS['v02-garden'].replace('hero.waterNeeded', '3');
    expect(complete('v02-garden', hardcoded, 2).status).toBe('success');
    expect(complete('v02-garden', hardcoded, 0).status).not.toBe('success');
    expect(complete('v02-garden', hardcoded, 1).status).not.toBe('success');
  });
  it('erkennt falsche Warenablagen und unnötiges Anzünden bereits brennender Laternen', () => {
    const wrong = complete('v03-market', VILLAGE_SOLUTIONS['v03-market'].replace('hero.isApple', 'true'));
    expect(wrong.status).toBe('error'); expect(wrong.delivered).toBeLessThan(wrong.required);
    const lanterns = complete('v04-lanterns', VILLAGE_SOLUTIONS['v04-lanterns'].replace('hero.lanternOff', 'true'));
    expect(lanterns.status).toBe('error'); expect(lanterns.message).toContain('brennt bereits');
  });
  it('stoppt und setzt auch laufende Transporte, Variablen und Laternen sauber zurück', () => {
    const session = new VillageJobSession('v04-lanterns'); session.start(VILLAGE_SOLUTIONS['v04-lanterns']);
    session.next(); session.next(); session.next(); session.next();
    expect(session.waitingForAction).toBe(true); session.stop(); session.completeAction({ x: 0, y: 0 });
    expect(session.visited).toEqual([]); expect(session.next()).toBeUndefined();
    session.reset(); expect(session.variables).toEqual({}); expect(session.status).toBe('idle'); expect(session.steps).toBe(0);
    expect(session.lit).toEqual(session.scenario.lit);
  });
  it('hält ein Endlosprogramm mit einer verständlichen Grenze an', () => {
    const session = complete('v01-baker', 'while (true) {}'); expect(session.status).toBe('error'); expect(session.message).toContain('512');
  });
});
