import type { VillageJobId } from '../gameplay/VillageJobs';

const flourTrip = 'hero.goTo("lager");\nhero.pickUpFlour();\nhero.goTo("baeckerei");\nhero.deliverFlour();\ngeliefert = geliefert + 1;\n';
export const VILLAGE_SOLUTIONS: Record<VillageJobId, string> = {
  'v01-baker': 'let geliefert = 0;\n' + flourTrip + flourTrip,
  'v02-garden': 'let geliefert = 0;\nlet benoetigt = hero.waterNeeded;\nwhile (geliefert < benoetigt) {\n hero.goTo("brunnen");\n hero.fillBucket();\n hero.goTo("garten");\n hero.waterGarden();\n geliefert++;\n}',
  'v03-market': 'let sortiert = 0;\nwhile (hero.goodsAvailable) {\n hero.goTo("markt");\n hero.takeGoods();\n if (hero.isApple) {\n  hero.goTo("obstlager");\n  hero.storeFruit();\n } else {\n  hero.goTo("warenlager");\n  hero.storeOther();\n }\n sortiert++;\n}',
  'v04-lanterns': 'let kontrolliert = 0;\nlet anzahlLaternen = hero.lanternCount;\nwhile (kontrolliert < anzahlLaternen) {\n hero.nextLantern();\n if (hero.lanternOff) { hero.lightLantern(); }\n kontrolliert++;\n}',
};
