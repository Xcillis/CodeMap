import type { ArkanId } from '../combat/types';
import type { CampaignState } from './Campaign';
import type { LessonId } from './WorldQuests';
import type { RegionId } from './WorldRegions';
import { QUEST_GIVERS } from './QuestNetwork';

export interface ArkanaEncounter { id: ArkanId; name: string; region: RegionId; x: number; y: number; color: number; afterLesson?: LessonId }

export const MOOSLING_FIND_HINT = 'Folge von Lyra aus dem unteren Waldweg nach rechts bis zu Tala. Moosling wartet links unterhalb von ihr direkt am Wegrand.';

/** Encounter availability never grants ownership; the player still has to find and recruit. */
export const ARKANA_ENCOUNTERS: readonly ArkanaEncounter[] = [
  { id: 'frostmolch', name: 'Frostmolch', region: 'forest', x: 2510, y: 540, color: 0x60c7e5, afterLesson: 'q13-lichtpfad' },
  { id: 'glutling', name: 'Glutling', region: 'valley', x: 600, y: 650, color: 0xef934a },
  { id: 'felsbock', name: 'Felsbock', region: 'valley', x: 1260, y: 560, color: 0xa99b83, afterLesson: 'q12-steinrutsch' },
  { id: 'moosling', name: 'Moosling', region: 'forest', x: QUEST_GIVERS.tala.x - 120, y: QUEST_GIVERS.tala.y + 80, color: 0x78bc69, afterLesson: 'q05-aufmerksam' },
];

export function encounterUnlocked(state: CampaignState, species: ArkanId): boolean {
  const encounter = ARKANA_ENCOUNTERS.find((item) => item.id === species);
  return Boolean(encounter && encounter.region === state.region && (!encounter.afterLesson || state.completed.includes(encounter.afterLesson)));
}
export function availableArkanaEncounters(state: CampaignState): readonly ArkanaEncounter[] {
  return ARKANA_ENCOUNTERS.filter((encounter) => encounterUnlocked(state, encounter.id) && !state.owned.some((owned) => owned.speciesId === encounter.id));
}
