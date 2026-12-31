import type { FoodItem, Macros, MicroKey, Micros } from '../types';
import { CATEGORY_MICROS, matchFood } from './localFoodDb';

const n = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(',', '.')) : 0) || 0;

export const MICRO_REF: { key: MicroKey; label: string; ref: number; unit: string }[] = [
  { key: 'vitA', label: 'Vitamine A', ref: 800, unit: 'µg' }, { key: 'vitB6', label: 'Vitamine B6', ref: 1.4, unit: 'mg' },
  { key: 'vitB12', label: 'Vitamine B12', ref: 2.5, unit: 'µg' }, { key: 'vitC', label: 'Vitamine C', ref: 80, unit: 'mg' },
  { key: 'vitD', label: 'Vitamine D', ref: 5, unit: 'µg' }, { key: 'vitE', label: 'Vitamine E', ref: 12, unit: 'mg' },
  { key: 'folate', label: 'Foliumzuur', ref: 200, unit: 'µg' }, { key: 'calcium', label: 'Calcium', ref: 800, unit: 'mg' },
  { key: 'iron', label: 'IJzer', ref: 14, unit: 'mg' }, { key: 'magnesium', label: 'Magnesium', ref: 375, unit: 'mg' },
  { key: 'potassium', label: 'Kalium', ref: 2000, unit: 'mg' }, { key: 'zinc', label: 'Zink', ref: 10, unit: 'mg' },
  { key: 'phosphorus', label: 'Fosfor', ref: 700, unit: 'mg' }, { key: 'sodium', label: 'Natrium', ref: 2400, unit: 'mg' },
];

export function microTotals(items: FoodItem[]) {
  const total: Micros = {};
  let estimated = 0, unknown = 0;
  for (const i of items) {
    let micros = i.microsPer100g;
    if (!micros) {
      micros = matchFood(i.name)?.microsPer100g;
      if (micros) estimated++;
      else { micros = { ...CATEGORY_MICROS.gerecht, sodium: i.per100.salt * 400 }; unknown++; }
    }
    for (const { key } of MICRO_REF) total[key] = (total[key] ?? 0) + ((micros[key] ?? 0) * i.grams) / 100;
  }
  return { total, estimated: estimated + unknown };
}

// ---------- Open Food Facts ----------
type Off = Record<string, unknown> & { nutriments?: Record<string, unknown> };
export interface OffProduct extends FoodItem { nutriscore?: string; code?: string; portion: number }
const FIELDS = 'code,product_name,product_name_nl,brands,serving_quantity,serving_size,nutriscore_grade,nutriments';
const APP = 'app_name=VYRA&app_version=1.0';

export function fromOff(p: Off): OffProduct | null {
  const x = p.nutriments ?? {};
  const name = String(p.product_name_nl || p.product_name || '').trim();
  const kcal = x['energy-kcal_100g'] != null ? n(x['energy-kcal_100g']) : n(x.energy_100g) / 4.184;
  if (!name || (!kcal && x['energy-kcal_100g'] == null)) return null;
  const per100: Macros = {
    kcal, protein: n(x.proteins_100g), carbs: n(x.carbohydrates_100g), sugar: n(x.sugars_100g), fat: n(x.fat_100g),
    satFat: n(x['saturated-fat_100g']), fiber: n(x.fiber_100g), salt: n(x.salt_100g),
  };
  // Open Food Facts geeft micronutriënten in gram per 100 g.
  const map: [MicroKey, string, number][] = [
    ['vitA', 'vitamin-a', 1e6], ['vitB6', 'vitamin-b6', 1e3], ['vitB12', 'vitamin-b12', 1e6], ['vitC', 'vitamin-c', 1e3],
    ['vitD', 'vitamin-d', 1e6], ['vitE', 'vitamin-e', 1e3], ['folate', 'vitamin-b9', 1e6], ['calcium', 'calcium', 1e3],
    ['iron', 'iron', 1e3], ['magnesium', 'magnesium', 1e3], ['potassium', 'potassium', 1e3], ['zinc', 'zinc', 1e3],
    ['phosphorus', 'phosphorus', 1e3], ['sodium', 'sodium', 1e3],
  ];
  const micros: Micros = {};
  for (const [key, field, f] of map) if (x[`${field}_100g`] != null) micros[key] = n(x[`${field}_100g`]) * f;
  const portion = n(p.serving_quantity) || 100;
  const fallback = matchFood(name)?.microsPer100g;
  return {
    name, brand: String(p.brands || '') || undefined, per100, grams: portion, portion, code: String(p.code || ''),
    microsPer100g: Object.keys(micros).length ? { ...fallback, ...micros } : undefined,
    nutriscore: /^[a-e]$/.test(String(p.nutriscore_grade)) ? String(p.nutriscore_grade).toUpperCase() : undefined,
    source: 'Open Food Facts',
  };
}

export async function offBarcode(code: string): Promise<OffProduct | null> {
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}?fields=${FIELDS}&${APP}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Open Food Facts is even niet bereikbaar.');
  const j = await res.json();
  return j.product ? fromOff(j.product) : null;
}

/** Vrije tekst zoeken kan niet via v2; daarom de zoekfunctie van cgi/search.pl (max. 10 per minuut). */
export async function offSearch(q: string): Promise<OffProduct[]> {
  const res = await fetch(`https://nl.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=15&fields=${FIELDS}&${APP}`);
  if (!res.ok) throw new Error('Open Food Facts is even niet bereikbaar. Probeer het over een minuut nog eens.');
  const j = await res.json();
  return (j.products ?? []).map(fromOff).filter(Boolean) as OffProduct[];
}
