import type { FoodItem, Micros } from '../types';

// Indicatieve gemiddelden per 100 g (orde van grootte zoals NEVO); controleer het etiket voor exacte waarden.
type Cat = 'brood' | 'graan' | 'zuivel' | 'kaas' | 'vlees' | 'vis' | 'ei' | 'peul' | 'groente' | 'fruit' | 'noot' | 'vetstof' | 'snack' | 'drank' | 'gerecht';

const m = (vitA: number, vitB6: number, vitB12: number, vitC: number, vitD: number, vitE: number, folate: number, calcium: number, iron: number, magnesium: number, potassium: number, zinc: number, phosphorus: number): Micros =>
  ({ vitA, vitB6, vitB12, vitC, vitD, vitE, folate, calcium, iron, magnesium, potassium, zinc, phosphorus });

export const CATEGORY_MICROS: Record<Cat, Micros> = {
  brood: m(0, .15, 0, 0, 0, .7, 40, 40, 2, 60, 250, 1.5, 180),
  graan: m(0, .1, 0, 0, 0, .3, 15, 20, 1, 40, 120, 1, 120),
  zuivel: m(20, .05, .4, 1, 0, .1, 10, 120, .1, 12, 160, .5, 100),
  kaas: m(250, .07, 1.5, 0, .3, .5, 25, 700, .2, 30, 90, 3.5, 450),
  vlees: m(10, .4, 1.2, 0, .3, .3, 8, 12, 1.1, 23, 300, 2.5, 200),
  vis: m(30, .4, 4, 0, 6, 1.5, 10, 20, .6, 30, 350, .7, 240),
  ei: m(180, .12, 1.6, 0, 1.8, 1.5, 60, 55, 1.8, 12, 130, 1.3, 190),
  peul: m(3, .15, 0, 1, 0, .5, 80, 45, 2.2, 40, 300, 1.1, 130),
  groente: m(150, .15, 0, 25, 0, .8, 60, 40, .8, 18, 280, .3, 40),
  fruit: m(20, .1, 0, 25, 0, .4, 15, 15, .3, 14, 200, .1, 20),
  noot: m(2, .35, 0, 1, 0, 8, 60, 90, 3, 180, 650, 3.5, 420),
  vetstof: m(400, 0, .1, 0, 4, 10, 0, 10, 0, 1, 20, 0, 10),
  snack: m(10, .1, .1, 1, 0, 2, 20, 50, 1.2, 35, 300, .8, 110),
  drank: m(0, 0, 0, 1, 0, 0, 1, 8, 0, 5, 40, 0, 5),
  gerecht: m(60, .15, .4, 8, .2, .8, 25, 40, 1, 25, 220, 1, 110),
};

// naam | categorie | kcal eiwit kh suiker vet verz.vet vezels zout | portie (g)
const RAW = `
Volkorenbrood|brood|235 11 39 2.5 2.8 .6 6.5 1|35
Bruinbrood|brood|245 9.5 44 3 2.8 .6 4.5 1|35
Witbrood|brood|260 8.5 49 3.5 2.5 .6 2.7 1|35
Roggebrood donker|brood|200 6 37 5 1.2 .2 8 1.1|40
Beschuit|brood|400 13 72 8 6 2 5 .7|10
Cracker volkoren|brood|400 12 62 3 9 1.5 11 1.3|12
Havermout droog|graan|375 13 59 1 7 1.3 10 0|40
Muesli ongezoet|graan|365 11 60 15 7 1.2 9 .1|45
Rijst gekookt|graan|135 3 30 0 .3 .1 .6 0|150
Zilvervliesrijst gekookt|graan|140 3 29 0 1 .2 2 0|150
Pasta gekookt|graan|155 5.5 30 .5 1 .2 2 0|180
Volkorenpasta gekookt|graan|150 6 27 1 1.5 .3 4.5 0|180
Couscous gekookt|graan|125 4.5 25 .3 .5 .1 2 0|150
Aardappelen gekookt|groente|80 2 17 .8 .1 0 1.8 0|200
Zoete aardappel gekookt|groente|85 1.6 19 6 .1 0 2.5 .1|180
Aardappelpuree|gerecht|105 2.2 14 1.5 4 2 1.5 .7|200
Frites uit oven|snack|190 3 30 .5 6 1 3 .5|150
Halfvolle melk|zuivel|46 3.5 4.7 4.7 1.5 1 0 .1|200
Volle yoghurt|zuivel|62 3.6 4 4 3.2 2.1 0 .1|150
Magere yoghurt|zuivel|37 4 4.5 4.5 .2 .1 0 .1|150
Griekse yoghurt 10%|zuivel|125 4 4 4 10 6.5 0 .1|150
Magere kwark|zuivel|55 10 3.5 3.5 .2 .1 0 .1|200
Skyr naturel|zuivel|62 11 4 4 .2 .1 0 .1|150
Hüttenkäse|zuivel|90 12 2 2 4 2.6 0 .7|100
Sojadrink ongezoet|zuivel|33 3.3 .2 .1 1.9 .3 .6 .1|200
Sojayoghurt ongezoet|zuivel|45 4 1 .5 2.3 .4 1 .1|150
Jonge kaas 48+|kaas|370 23 0 0 31 20 0 1.8|20
30+ kaas|kaas|280 30 0 0 18 11 0 1.8|20
Mozzarella|kaas|255 18 1 1 20 13 0 .7|60
Feta|kaas|275 17 1 1 23 15 0 2.7|40
Ei gekookt|ei|140 12.5 .7 .5 10 2.8 0 .3|55
Omelet|ei|185 12 1 .8 14.5 4 0 .8|120
Kipfilet bereid|vlees|150 31 0 0 2.5 .7 0 .2|120
Kipdij bereid|vlees|200 25 0 0 11 3 0 .3|120
Rundergehakt bereid|vlees|250 25 0 0 17 7 0 .2|100
Halfom gehakt bereid|vlees|270 23 1 0 19 8 0 .2|100
Biefstuk bereid|vlees|160 29 0 0 5 2 0 .2|120
Varkenshaas bereid|vlees|150 28 0 0 4 1.4 0 .2|120
Rookworst|vlees|300 13 2 1 27 10 0 2.2|80
Ham|vlees|110 19 1 1 3.5 1.2 0 2.3|20
Kipfilet vleeswaren|vlees|105 21 1 1 2 .6 0 2.2|20
Zalm bereid|vis|220 23 0 0 14 3 0 .2|120
Kabeljauw bereid|vis|95 22 0 0 .7 .1 0 .3|130
Tonijn in water|vis|110 26 0 0 .8 .3 0 1|100
Makreel gerookt|vis|305 21 0 0 25 6 0 1.8|75
Hollandse nieuwe|vis|215 17 0 0 16 4 0 2.5|80
Garnalen gekookt|vis|90 20 0 0 1 .3 0 1.5|100
Tofu|peul|130 14 1.5 .5 7.5 1.2 1.5 0|100
Tempeh|peul|190 19 8 0 9 2 6 0|100
Linzen gekookt|peul|115 9 18 1 .5 .1 4.5 0|150
Kikkererwten uit blik|peul|130 7 16 .5 2.5 .3 6 .5|130
Bruine bonen uit pot|peul|105 7 15 .5 .6 .1 7 .6|150
Hummus|peul|280 7.5 11 .5 22 2.5 6 1.2|30
Broccoli gekookt|groente|30 3 2.5 1.5 .5 .1 3 0|150
Bloemkool gekookt|groente|22 2 2.5 2 .2 0 2 0|150
Sperziebonen gekookt|groente|28 2 4 1.5 .2 0 3.4 0|150
Spinazie gekookt|groente|22 2.8 .8 .5 .5 .1 2.6 .2|150
Boerenkool gekookt|groente|35 3 2.5 1 .7 .1 4 0|150
Wortel|groente|35 .8 6.5 6 .2 0 2.8 .1|80
Tomaat|groente|20 .9 3 3 .3 0 1.3 0|100
Komkommer|groente|12 .7 1.8 1.5 .1 0 .8 0|100
Paprika|groente|28 1 5 4.5 .3 0 2 0|100
Sla gemengd|groente|15 1.3 1.5 1 .2 0 1.5 0|75
Ui|groente|36 1 7 5 .1 0 1.8 0|60
Champignons|groente|18 2.5 .5 .3 .3 .1 1.5 0|100
Groentesoep|gerecht|30 1.3 3.5 2 1 .3 1 .8|300
Tomatensoep|gerecht|40 1 5 4 1.6 .5 .8 .8|300
Erwtensoep|gerecht|85 5.5 7 1.5 3.5 1.2 3 .9|350
Stamppot boerenkool|gerecht|100 3.5 11 1 4.5 1.5 2 .6|400
Hutspot|gerecht|90 2.5 11 3 3.8 1.3 2 .6|400
Lasagne|gerecht|155 8 13 3 8 3.5 1.2 .8|400
Nasi|gerecht|160 7 22 2 5 1 1.5 1|400
Spaghetti bolognese|gerecht|130 7 14 3 5 1.8 1.8 .6|400
Pizza margherita|gerecht|240 10 30 3 9 4 2 1.2|350
Appel|fruit|55 .3 12 11 .2 0 2 0|135
Banaan|fruit|95 1.1 21 17 .3 .1 2 0|120
Peer|fruit|55 .4 12 10 .1 0 3 0|160
Sinaasappel|fruit|50 .9 9 8.5 .2 0 2 0|130
Mandarijn|fruit|48 .8 10 9 .2 0 1.8 0|60
Aardbeien|fruit|35 .8 6 6 .3 0 2 0|150
Blauwe bessen|fruit|55 .7 11 9 .4 0 2.4 0|100
Druiven|fruit|75 .6 17 16 .3 .1 1 0|100
Kiwi|fruit|60 1.1 11 9 .5 0 3 0|75
Ongezouten noten|noot|630 20 9 4 55 7 8 0|25
Amandelen|noot|620 21 6 4 53 4 12 0|25
Walnoten|noot|690 15 7 3 65 6 6.5 0|25
Pindakaas 100%|noot|630 25 12 6 52 9 8 0|20
Olijfolie|vetstof|900 0 0 0 100 14 0 0|10
Halvarine|vetstof|360 .2 .5 .5 40 10 0 .5|7
Roomboter|vetstof|740 .7 .7 .7 82 54 0 .1|10
Mayonaise|vetstof|700 1 3 2 76 6 0 1.3|20
Hagelslag puur|snack|460 6 62 60 20 12 7 0|15
Jam|snack|240 .4 58 55 .1 0 1 0|15
Pure chocolade|snack|570 8 34 29 43 26 11 0|20
Melkchocolade|snack|540 7 55 54 32 19 2.5 .3|20
Stroopwafel|snack|460 4 68 37 19 9 2 .6|33
Ontbijtkoek|snack|300 3.5 68 37 1.2 .3 3 .7|30
Popcorn naturel|snack|385 12 62 1 4.5 .6 14 0|20
Chips naturel|snack|540 6 50 .5 34 3.5 4.5 1.3|30
Drop|snack|350 5 78 50 .5 .1 0 2.5|20
Koffie zwart|drank|2 .1 0 0 0 0 0 0|150
Thee zonder suiker|drank|1 0 0 0 0 0 0 0|200
Cappuccino halfvol|zuivel|40 2.7 3.8 3.8 1.5 1 0 .1|180
Sinaasappelsap|drank|45 .6 10 9 .1 0 .3 0|200
Frisdrank met suiker|drank|40 0 10 10 0 0 0 0|250
Havermelk|drank|45 .5 7 4 1.5 .2 .8 .1|200
`;

export const FOODS: (FoodItem & { portion: number })[] = RAW.trim().split('\n').map((line) => {
  const [name, cat, values, portion] = line.split('|');
  const [kcal, protein, carbs, sugar, fat, satFat, fiber, salt] = values.split(' ').map(Number);
  return {
    name, grams: Number(portion), portion: Number(portion), source: 'VYRA-voedingstabel (indicatief)',
    per100: { kcal, protein, carbs, sugar, fat, satFat, fiber, salt },
    microsPer100g: { ...CATEGORY_MICROS[cat as Cat], sodium: Math.round(salt * 400) },
  };
});

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function searchLocal(q: string) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  return words.length ? FOODS.filter((f) => words.every((w) => norm(f.name).includes(w))).slice(0, 12) : [];
}

/** Zoekt het best passende tabelproduct bij een losse ingrediëntnaam. */
export function matchFood(name: string) {
  const n = norm(name);
  let best: (typeof FOODS)[number] | undefined;
  let score = 0;
  for (const f of FOODS) {
    const words = norm(f.name).split(' ').filter((w) => !['gekookt', 'bereid', 'uit', 'oven', 'blik', 'pot', 'droog'].includes(w));
    const hit = words.filter((w) => n.includes(w)).reduce((s, w) => s + w.length, 0);
    const s = hit ? hit - f.name.length / 100 : 0;
    if (s > score && hit >= 2) { best = f; score = s; }
  }
  return best;
}
