// Pure receptlogica, gedeeld door client (tekst plakken, offline) en server (URL-import).

export interface Nutrition { kcal?: number; protein?: number; carbs?: number; sugar?: number; fat?: number; satFat?: number; fiber?: number; salt?: number }
export interface Recipe {
  title: string; image?: string; time?: string; servings: number; ingredients: string[];
  /** per portie, volgens de site */
  nutrition?: Nutrition; url: string; method: 'json_ld' | 'ai_web'; sources?: { title: string; url: string }[];
}

const UNITS: [RegExp, number][] = [
  [/^(kg|kilo(gram)?)\b\.?/, 1000], [/^(gram|gr|g)\b\.?/, 1], [/^(ml|milliliter)\b\.?/, 1], [/^(cl)\b\.?/, 10], [/^(dl)\b\.?/, 100],
  [/^(liter|l)\b\.?/, 1000], [/^(eetlepels?|el|tbsp)\b\.?/, 15], [/^(theelepels?|tl|tsp)\b\.?/, 5], [/^(kopjes?|cups?)(?![a-z])\.?/, 200],
  [/^(blik(je|ken|jes)?|pot(je|ten|jes)?)(?![a-z])/, 400], [/^(zak(je|ken|jes)?|pak(je|ken|jes)?)(?![a-z])/, 150], [/^(snuf(je|jes)?|mespunt(je)?)(?![a-z])/, 1],
  [/^(tenen|teen|teentjes?)(?![a-z])/, 4], [/^(plak(ken|jes)?|snee(tje|tjes)?)(?![a-z])/, 25], [/^(handjes?|handvol|handen)(?![a-z])/, 30],
];
const PIECE: [RegExp, number][] = [
  [/ei(eren)?\b/, 55], [/\bui(en)?\b/, 90], [/aardappel/, 100], [/wortel/, 80], [/paprika/, 150], [/tomaat|tomaten/, 90],
  [/appel/, 135], [/banaan|bananen/, 120], [/courgette/, 300], [/komkommer/, 350], [/citroen|limoen/, 80], [/kipfilet/, 150], [/wrap|tortilla/, 60],
];
const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

export function parseIngredient(line: string): { name: string; grams: number; guessed: boolean } {
  let s = line.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/^[\s\-•*]+/, '').replace(/(\d),(\d)/g, '$1.$2').trim();
  let qty: number | undefined;
  const m = s.match(/^(\d+(?:\.\d+)?)?\s*([½¼¾⅓⅔])|^(\d+)\s*\/\s*(\d+)|^(\d+(?:\.\d+)?)(?:\s*[-–]\s*(\d+(?:\.\d+)?))?/);
  if (m) {
    if (m[2]) qty = Number(m[1] || 0) + FRACTIONS[m[2]];
    else if (m[3]) qty = Number(m[3]) / Number(m[4] || 1);
    else qty = m[6] ? (Number(m[5]) + Number(m[6])) / 2 : Number(m[5]);
    s = s.slice(m[0].length).trim().replace(/^x\s+/, '');
  }
  let grams: number | undefined;
  for (const [re, size] of UNITS) {
    const u = s.match(re);
    if (u) { grams = (qty ?? 1) * size; s = s.slice(u[0].length).trim(); break; }
  }
  const guessed = grams === undefined;
  if (grams === undefined) {
    const piece = PIECE.find(([re]) => re.test(s))?.[1];
    grams = qty !== undefined ? qty * (piece ?? 80) : /zout|peper|naar smaak/.test(s) ? 1 : piece ?? 50;
  }
  const name = s.replace(/^(van|de|het|een)\s+/, '').trim() || line.trim();
  return { name, grams: Math.round(grams * 10) / 10, guessed };
}

export function firstUrl(text: string) {
  return text.match(/https?:\/\/[^\s<>"']+/i)?.[0].replace(/[).,;!?\]]+$/, '');
}
