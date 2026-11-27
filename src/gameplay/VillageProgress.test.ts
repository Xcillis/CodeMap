import { describe, expect, it } from 'vitest';
import { Campaign } from './Campaign';
import { LESSON_IDS } from './WorldQuests';
import { VILLAGE_JOB_IDS, normalizeVillageProgress } from './VillageJobs';
import { learnedVillageTerms } from './VillageLearning';

describe('Dorfaufträge im bestehenden Spielstand', () => {
  it('erhält Sammlung und alte Quests und speichert die neue Reihe einschließlich Laternenfreigabe', () => {
    const campaign = new Campaign({ version: 2, worldVersion: 1, region: 'village', introduced: true, completed: LESSON_IDS, owned: [{ speciesId: 'glutling' }] });
    const before = campaign.snapshot;
    expect(campaign.finishVillageJob('v04-lanterns', 3)).toBe(false);
    expect(campaign.villageJobDialog('v02-garden').action).toBeUndefined();
    for (const id of VILLAGE_JOB_IDS) {
      expect(campaign.villageJobDialog(id).action).toBe(`village-job:${id}`);
      if (id !== 'v01-baker') expect(campaign.finishVillageJob(id, 1)).toBe(false);
      expect(campaign.finishVillageJob(id, 3)).toBe(true);
    }
    const loaded = new Campaign(campaign.snapshot);
    expect(loaded.villageProgress).toEqual({ completed: [...VILLAGE_JOB_IDS], nightLights: true });
    expect(loaded.snapshot.completed).toEqual(before.completed); expect(loaded.snapshot.owned).toEqual(before.owned);
    expect(loaded.villageJobDialog('v01-baker').actionLabel).toContain('erneut'); expect(learnedVillageTerms(loaded.villageProgress.completed)).toHaveLength(5);
  });
  it('vergibt keine Dorfabschlüsse aus alten Trainingssiegen oder unvollständigen Voraussetzungen', () => {
    expect(normalizeVillageProgress(undefined)).toEqual({ completed: [], nightLights: false });
    expect(normalizeVillageProgress({ completed: ['v04-lanterns'], nightLights: true }).nightLights).toBe(false);
    expect(new Campaign().finishVillageJob('v01-baker', 1)).toBe(false);
    expect(learnedVillageTerms([])).toEqual([]);
  });
});
