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
