import type { MapPoint } from './VillagePlaces';
import type { HeroMethod, HeroQuery } from '../programming/PlayerProgram';

export const VILLAGE_JOB_IDS = ['v01-baker', 'v02-garden', 'v03-market', 'v04-lanterns'] as const;
export type VillageJobId = typeof VILLAGE_JOB_IDS[number];
export const isVillageJobId = (value: unknown): value is VillageJobId => VILLAGE_JOB_IDS.some((id) => id === value);
export interface VillageProgress { completed: VillageJobId[]; nightLights: boolean }
export function normalizeVillageProgress(raw: unknown): VillageProgress {
  const value = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const completed: VillageJobId[] = [];
  for (const id of VILLAGE_JOB_IDS) { if (!Array.isArray(value.completed) || !value.completed.includes(id)) break; completed.push(id); }
  return { completed, nightLights: completed.includes('v04-lanterns') };
}
export const jobReady = (id: VillageJobId, progress: VillageProgress): boolean => VILLAGE_JOB_IDS.slice(0, VILLAGE_JOB_IDS.indexOf(id)).every((prior) => progress.completed.includes(prior));
export const JOB_STATIONS = {
  lager: { x: 780, y: 1410, label: 'Mehllager' }, baeckerei: { x: 570, y: 1350, label: 'Bäckerei' },
  brunnen: { x: 1630, y: 1140, label: 'Brunnen' }, garten: { x: 1880, y: 1310, label: 'Pias Garten' },
  markt: { x: 1360, y: 1060, label: 'Waren am Markt' }, obstlager: { x: 1160, y: 1190, label: 'Obstlager' }, warenlager: { x: 1430, y: 1330, label: 'Bücherlager' },
} as const;
export type JobStation = keyof typeof JOB_STATIONS;
export const LANTERNS: readonly MapPoint[] = [{ x: 740, y: 1470 }, { x: 1120, y: 1210 }, { x: 1890, y: 1030 }, { x: 2030, y: 1190 }, { x: 2320, y: 1230 }];
export const lanternApproach = (index: number): MapPoint => ({ x: LANTERNS[index].x + 42, y: LANTERNS[index].y + 30 });
export interface VillageJob {
  id: VillageJobId; title: string; giver: string; person: 'baker' | 'pia' | 'merchant' | 'keeper'; point: MapPoint;
  introduction: string; objective: string; hint: string; reward: string; starter: string; counter: string;
  methods: readonly HeroMethod[]; queries: readonly HeroQuery[]; stations: readonly JobStation[]; trials: number;
}
export const VILLAGE_JOBS: readonly VillageJob[] = [
  { id: 'v01-baker', title: 'Mehl für die Bäckerei', giver: 'Bäcker Bero', person: 'baker', point: { x: 640, y: 1450 }, counter: 'geliefert', trials: 1,
    introduction: 'Bero braucht zwei Mehlsäcke. Hole immer einen Sack aus dem Lager und bringe ihn zur Bäckerei. Deine eigene Figur führt die Befehle aus.\n\nMerke dir die Zahl der gelieferten Säcke in einem benannten Speicherplatz. Ein solcher Speicherplatz heißt Variable. Mit „lege Variable geliefert an mit 0“ gibst du ihr den Anfangswert 0. Im Textmodus heißt das let geliefert = 0;. Das heißt Deklarieren und Initialisieren. Nach jeder echten Lieferung erhöhst du den Wert mit „ändere geliefert um 1“. Im Textmodus heißt das geliefert += 1;. So wird die Variable zum Zähler.\n\nDie Vorlage enthält den ersten Transport. Ergänze einen zweiten Transport und erhöhe den Zähler erneut. Hier brauchst du noch keine Schleife.',
    objective: 'Liefere zwei Mehlsäcke. Beginne geliefert bei 0 und erhöhe den Zähler nach jeder Lieferung um 1.',
    hint: 'Ein Sack pro Weg: goTo("lager"), pickUpFlour(), goTo("baeckerei"), deliverFlour(). Danach „ändere geliefert um 1“ (im Textmodus geliefert += 1;). Wiederhole diese Befehle für den zweiten Sack.',
    reward: 'Die Mehlsäcke stehen bei Bero. Dein Zähler stimmt mit den echten Lieferungen überein. Du erhältst das Abzeichen „Dorfhelfer:in“. Pia am Brunnen zeigt dir als Nächstes, wie eine Bedingung die Zahl der Wiederholungen bestimmt.',
    starter: 'let geliefert = 0;\n\nhero.goTo("lager");\nhero.pickUpFlour();\nhero.goTo("baeckerei");\nhero.deliverFlour();\ngeliefert += 1;\n\n// Ergänze den zweiten Transport und erhöhe geliefert erneut.\n',
    methods: ['goTo', 'pickUpFlour', 'deliverFlour'], queries: [], stations: ['lager', 'baeckerei'] },
  { id: 'v02-garden', title: 'Wasser für Pias Garten', giver: 'Gärtnerin Pia', person: 'pia', point: { x: 1510, y: 1120 }, counter: 'geliefert', trials: 3,
    introduction: 'Pia braucht je nach Wetter unterschiedlich viele Eimer Wasser. Lies die benötigte Zahl mit hero.waterNeeded. Hole Wasser am Brunnen und bringe es zum Garten.\n\nPrüfe vor jedem Weg, ob geliefert noch kleiner als benoetigt ist. Solange das wahr ist, wird der Ablauf wiederholt. Die bekannte while-Schleife verwendet hier erstmals Variablen in ihrer Bedingung. Wenn beide Zahlen gleich sind, wird die Bedingung falsch und die Schleife endet.\n\nErhöhe geliefert nach jedem Bewässern mit geliefert++;. Das ist die kurze Schreibweise für geliefert = geliefert + 1;. Dasselbe Programm muss drei unterschiedliche Wassermengen schaffen.',
    objective: 'Bewässere den Garten genau so oft wie benötigt. Nutze die Variablen geliefert und benoetigt in einer while-Schleife.',
    hint: 'Setze benoetigt auf hero.waterNeeded. In while (geliefert < benoetigt) gehören der Weg zum Brunnen, fillBucket(), der Weg zum Garten, waterGarden() und danach geliefert++;.',
    reward: 'Der Garten ist bewässert. Derselbe Ablauf passt sich an unterschiedliche Wassermengen an. Du erhältst Pias Gartenband. Ivo am Markt braucht nun Hilfe beim Sortieren.',
    starter: 'let geliefert = 0;\nlet benoetigt = hero.waterNeeded;\n\nwhile (geliefert < benoetigt) {\n  hero.goTo("brunnen");\n  hero.fillBucket();\n  // Gehe zum Garten, bewässere ihn und erhöhe geliefert.\n}\n',
    methods: ['goTo', 'fillBucket', 'waterGarden'], queries: ['waterNeeded'], stations: ['brunnen', 'garten'] },
  { id: 'v03-market', title: 'Ordnung auf dem Markt', giver: 'Markthändler Ivo', person: 'merchant', point: { x: 1320, y: 1100 }, counter: 'sortiert', trials: 3,
    introduction: 'Am Markt liegen Äpfel und Bücher in wechselnder Reihenfolge. Hole jeweils eine Ware. Ein Apfel gehört ins Obstlager, ein Buch ins Bücherlager. hero.goodsAvailable fragt, ob am Markt noch Waren liegen. hero.isApple prüft die gerade getragene Ware.\n\nWiederhole den Transport, solange Waren vorhanden sind. Entscheide innerhalb der Schleife mit if und else, wohin die aktuelle Ware gehört. Die Entscheidung muss nach jedem Aufnehmen neu geprüft werden. Zähle jede richtig eingelagerte Ware in sortiert.',
    objective: 'Sortiere alle Waren mit while und if/else in das passende Lager. Zähle jede richtige Ablage in sortiert.',
    hint: 'Nimm am Markt mit takeGoods() eine Ware auf. Prüfe danach hero.isApple. Äpfel: goTo("obstlager") und storeFruit(); sonst: goTo("warenlager") und storeOther(). Danach sortiert++;.',
    reward: 'Alle Waren liegen richtig. Die Entscheidung wurde für jede neue Ware erneut geprüft. Du erhältst Ivos Marktzeichen. Lene am östlichen Dorfweg wartet mit dem letzten Auftrag.',
    starter: 'let sortiert = 0;\n\nwhile (hero.goodsAvailable) {\n  hero.goTo("markt");\n  hero.takeGoods();\n  if (hero.isApple) {\n    // Bringe den Apfel ins Obstlager.\n  } else {\n    // Bringe das Buch ins Bücherlager.\n  }\n  // Erhöhe sortiert nach der richtigen Ablage.\n}\n',
    methods: ['goTo', 'takeGoods', 'storeFruit', 'storeOther'], queries: ['goodsAvailable', 'isApple'], stations: ['markt', 'obstlager', 'warenlager'] },
  { id: 'v04-lanterns', title: 'Licht für Auenquell', giver: 'Laternenwärterin Lene', person: 'keeper', point: { x: 2070, y: 1350 }, counter: 'kontrolliert', trials: 3,
    introduction: 'Am Abend werden die Dorfstraßen dunkel. Kontrolliere alle Laternen. Einige brennen schon; nur erloschene Laternen dürfen angezündet werden. Jede neue Flamme macht die Umgebung sichtbar heller.\n\nDu kennst Variablen, Zähler, while und if. Verbinde sie nun selbstständig: hero.lanternCount nennt die Zahl der zu prüfenden Laternen. hero.nextLantern() geht zur nächsten Laterne. Dort prüft hero.lanternOff, ob sie aus ist. hero.lightLantern() zündet sie an. Erhöhe kontrolliert nach jeder Prüfung, auch wenn die Laterne schon brannte.\n\nDasselbe Programm wird mit unterschiedlichen Anzahlen, Reihenfolgen und Lichtzuständen geprüft. Anschließend bleibt die Dorfbeleuchtung dauerhaft freigeschaltet.',
    objective: 'Kontrolliere alle Laternen mit einer bedingten Schleife. Zünde ausschließlich erloschene Laternen an und zähle jede Kontrolle.',
    hint: 'Beginne kontrolliert bei 0 und lies anzahlLaternen aus hero.lanternCount. Gehe in der while-Schleife zur nächsten Laterne. Zünde sie nur bei hero.lanternOff an. Danach kontrolliert++;.',
    reward: 'Auenquell leuchtet! Dein Programm passt sich an Laternenzahl und Zustand an und vermeidet unnötige Aktionen. Du erhältst das Abzeichen „Licht von Auenquell“. Die Beleuchtung bleibt nach dem Neuladen erhalten.',
    starter: 'let kontrolliert = 0;\nlet anzahlLaternen = hero.lanternCount;\n\n// Schreibe eine while-Schleife mit einer Entscheidung im Inneren.\n',
    methods: ['nextLantern', 'lightLantern'], queries: ['lanternCount', 'lanternOff'], stations: [] },
];
export const getVillageJob = (id: VillageJobId): VillageJob => VILLAGE_JOBS.find((job) => job.id === id)!;

export interface JobScenario { water: number; goods: ('apple' | 'book')[]; lanternOrder: number[]; lit: boolean[] }
export function jobScenario(trial: number): JobScenario {
  return [
    { water: 2, goods: ['apple', 'book', 'apple'], lanternOrder: [0, 1, 2], lit: [false, true, false, false, false] },
    { water: 5, goods: ['book', 'apple', 'book', 'apple'], lanternOrder: [3, 1, 0, 2], lit: [true, false, false, true, false] },
    { water: 3, goods: ['book', 'book', 'apple', 'apple', 'book'], lanternOrder: [4, 2, 0, 3, 1], lit: [false, true, false, true, false] },
  ][trial % 3] as JobScenario;
}
