import type { Activity, ActivityLevel, AppData, FoodItem, Macros, Meal, Profile, Sickness } from '../types';
import { daysBetween, today } from './date';

export const ACTIVITY_FACTOR: Record<ActivityLevel, number> = { thuis: 1.2, licht: 1.375, matig: 1.55, actief: 1.725 };
/** Stappen die al in de activiteitsfactor zitten; alleen wat daarboven komt telt extra. */
export const BASE_STEPS: Record<ActivityLevel, number> = { thuis: 3000, licht: 5000, matig: 7500, actief: 10000 };

export const MAX_DEFICIT = 750;
export const kcalFloor = (p: Profile) => (p.sex === 'man' ? 1500 : 1200);
export const minHealthyWeight = (heightCm: number) => Math.ceil(18.5 * (heightCm / 100) ** 2);

export const latestWeight = (d: AppData) =>
  [...d.weights].sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.kg ?? d.profile?.startWeight ?? 70;

export function bmr(p: Profile, kg: number) {
  const base = 10 * kg + 6.25 * p.heightCm - 5 * p.age;
  return base + (p.sex === 'man' ? 5 : p.sex === 'vrouw' ? -161 : -78);
}
export const tdee = (p: Profile, kg: number) => bmr(p, kg) * ACTIVITY_FACTOR[p.activityLevel];

export const tracksCycle = (p: Profile) => p.sex !== 'man' && p.cyclePattern !== 'geen_cyclus';

export interface Phase { day: number; key: 'menstruatie' | 'folliculair' | 'ovulatie' | 'luteaal' | 'pil'; label: string; note: string; uncertain: boolean; late: boolean }

export function cyclePhase(d: AppData, date = today()): Phase | null {
  const p = d.profile;
  if (!p || !tracksCycle(p)) return null;
  const start = [...d.periodStarts].filter((s) => s <= date).sort().at(-1);
  if (!start) return null;
  const since = daysBetween(start, date);
  const len = p.cycleLength || 28;
  const late = since >= len + 7;
  const day = (since % len) + 1;
  const uncertain = p.cyclePattern === 'onregelmatig' || since >= len;
  const mk = (key: Phase['key'], label: string, note: string): Phase => ({ day: late ? since + 1 : day, key, label, note, uncertain, late });
  if (late) return mk('folliculair', 'Fase onbekend', 'Log een nieuwe menstruatie zodra die begint.');
  if (p.cyclePattern === 'anticonceptie')
    return day <= 5 ? mk('menstruatie', 'Onttrekkingsdagen', 'Rustig aan mag. Warm en voedzaam eten kan fijn zijn.')
      : mk('pil', 'Anticonceptiedagen', 'Hormonen zijn gelijkmatiger. Let vooral op slaap en herstel.');
  if (day <= 5) return mk('menstruatie', 'Menstruatie', 'Extra ijzer (peulvruchten, groene groente) en warmte kunnen prettig zijn. Bewegen mag zacht.');
  const ovu = len - 14;
  if (day < ovu - 1) return mk('folliculair', 'Folliculaire fase', 'Vaak wat meer energie. Een mooi moment voor kracht of een stevige wandeling.');
  if (day <= ovu + 1) return mk('ovulatie', 'Rond de eisprong', 'Luister naar je lijf en drink goed.');
  return mk('luteaal', 'Luteale fase', 'Meer trek en vocht vasthouden is normaal. Vezels, eiwit en regelmaat helpen.');
}

/** Kleine nuance in de luteale fase: het rustverbruik ligt dan vaak iets hoger. */
export const cycleKcal = (phase: Phase | null) => (phase?.key === 'luteaal' && !phase.uncertain ? 100 : 0);

export const SICKNESS: Record<Sickness, { label: string; deficit: number; water: number; steps: number; advice: string }> = {
  geen: { label: 'Niet ziek', deficit: 1, water: 0, steps: 1, advice: '' },
  mild: { label: 'Mild ziek', deficit: 0.5, water: 250, steps: 0.6, advice: 'Doe wat goed voelt. Warme soep en regelmatig drinken helpen.' },
  koorts: { label: 'Koorts', deficit: 0, water: 750, steps: 0.2, advice: 'Rust staat voorop. Drink kleine beetjes, vaak. Neem contact op met je huisarts bij benauwdheid, sufheid, niet kunnen drinken, koorts boven 40 °C of koorts die langer dan 3 dagen duurt.' },
  maagdarm: { label: 'Maag-darm', deficit: 0, water: 500, steps: 0.3, advice: 'Kleine slokjes en licht eten (bouillon, rijst, banaan, beschuit). Bel je huisarts als drinken niet binnenblijft, bij bloed of bij weinig plassen.' },
  herstel: { label: 'Herstellende', deficit: 0, water: 250, steps: 0.6, advice: 'Bouw rustig op. Genoeg eiwit ondersteunt je herstel.' },
};

export function dayPlan(d: AppData, date = today()) {
  const p = d.profile!;
  const log = d.days[date] ?? {};
  const sick = SICKNESS[log.sickness ?? 'geen'];
  const tired = log.mood === 'moe' || log.mood === 'overprikkeld' || log.mood === 'neerslachtig' || (log.energy ?? 3) <= 2
    || (log.signals ?? []).some((s) => s === 'krampen' || s === 'slecht geslapen');
  const kg = latestWeight(d);
  const maintenance = tdee(p, kg);
  const extra = cycleKcal(cyclePhase(d, date));
  const deficit = Math.min(Math.max(p.deficit, 0), MAX_DEFICIT) * sick.deficit;
  const target = Math.round(Math.max(maintenance - deficit + extra, Math.min(kcalFloor(p), maintenance)));
  return {
    kg, maintenance, target,
    water: p.waterGoal + sick.water,
    steps: Math.round((p.stepGoal * Math.min(sick.steps, tired ? 0.7 : 1)) / 100) * 100,
    tired, sick,
    protein: Math.round(Math.min(kg, 25 * (p.heightCm / 100) ** 2) * 1.4),
    carbs: Math.round((target * 0.45) / 4),
    fat: Math.round((target * 0.32) / 9),
    fiber: p.sex === 'man' ? 40 : 30,
  };
}

export interface Exercise { kind: string; met: [number, number, number]; cadence: number }
export const EXERCISES: Exercise[] = [
  { kind: 'Wandelen', met: [2.8, 3.5, 4.3], cadence: 100 }, { kind: 'Stevig wandelen', met: [4.3, 5, 6.3], cadence: 120 },
  { kind: 'Hardlopen', met: [7, 9.8, 11.8], cadence: 160 }, { kind: 'Fietsen', met: [4, 6.8, 10], cadence: 0 },
  { kind: 'Zwemmen', met: [4.8, 6, 9.8], cadence: 0 }, { kind: 'Krachttraining', met: [3.5, 5, 6], cadence: 0 },
  { kind: 'Beenkracht', met: [3.5, 5, 6], cadence: 0 }, { kind: 'Yoga', met: [2, 2.8, 4], cadence: 0 },
  { kind: 'Schoonmaken', met: [2.3, 3.3, 3.8], cadence: 40 }, { kind: 'Zwaar huishouden', met: [3.5, 4, 5], cadence: 40 },
  { kind: 'Dansen', met: [3, 5, 7.8], cadence: 80 }, { kind: 'Traplopen', met: [4, 6, 8.8], cadence: 80 },
  { kind: 'Tuinieren', met: [2.5, 3.8, 5], cadence: 30 }, { kind: 'Rust', met: [1, 1.2, 1.3], cadence: 0 },
  { kind: 'Overig', met: [2.5, 4, 6], cadence: 0 },
];
export const INTENSITY = ['licht', 'matig', 'intensief'] as const;

/** Extra verbruik bovenop rust. Met hartslag: formule van Keytel (2005), anders MET. */
export function activityKcal(p: Profile, kg: number, kind: string, intensity: Activity['intensity'], minutes: number, hr?: number) {
  if (kind === 'Rust') return 0;
  const rest = (bmr(p, kg) / 1440) * minutes;
  if (hr && hr >= 90 && hr <= 210) {
    const male = (-55.0969 + 0.6309 * hr + 0.1988 * kg + 0.2017 * p.age) / 4.184;
    const female = (-20.4022 + 0.4472 * hr - 0.1263 * kg + 0.074 * p.age) / 4.184;
    const perMin = p.sex === 'man' ? male : p.sex === 'vrouw' ? female : (male + female) / 2;
    return Math.max(0, Math.round(perMin * minutes - rest));
  }
  const met = (EXERCISES.find((e) => e.kind === kind) ?? EXERCISES.at(-1)!).met[INTENSITY.indexOf(intensity)];
  return Math.max(0, Math.round((met - 1) * kg * (minutes / 60)));
}

export function burned(d: AppData, date: string) {
  const p = d.profile!;
  const kg = latestWeight(d);
  const acts = d.activities.filter((a) => a.date === date);
  // Stappen van activiteiten die al in de teller zitten halen we eraf: hun kcal telt via de activiteit.
  const covered = acts.filter((a) => a.stepsAlreadyCounted).reduce((s, a) => s + a.minutes * (EXERCISES.find((e) => e.kind === a.kind)?.cadence ?? 0), 0);
  const extraSteps = Math.max(0, (d.days[date]?.steps ?? 0) - covered - BASE_STEPS[p.activityLevel]);
  const steps = extraSteps * kg * 0.0004;
  const activity = acts.reduce((s, a) => s + a.kcal, 0);
  return { base: tdee(p, kg), steps, activity, total: tdee(p, kg) + steps + activity };
}

export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, sugar: 0, fat: 0, satFat: 0, fiber: 0, salt: 0 };
export function sumItems(items: FoodItem[]): Macros {
  const out = { ...ZERO };
  for (const i of items) for (const k of Object.keys(out) as (keyof Macros)[]) out[k] += ((i.per100[k] || 0) * i.grams) / 100;
  return out;
}
export const mealsOn = (d: AppData, date: string): Meal[] => d.meals.filter((m) => m.date === date);
export const eaten = (d: AppData, date: string) => sumItems(mealsOn(d, date).flatMap((m) => m.items));

export function periodStats(d: AppData, dates: string[]) {
  const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
  const eatenBy = dates.map((x) => ({ date: x, kcal: eaten(d, x).kcal }));
  // Dagen met heel weinig logs zijn waarschijnlijk onvolledig en tellen niet mee in het verschil.
  const complete = eatenBy.filter((x) => x.kcal >= 800 && x.date !== today());
  const vals = (k: 'steps' | 'water' | 'sleepHours' | 'energy') => dates.map((x) => d.days[x]?.[k]).filter((v): v is number => v != null);
  return {
    eaten: avg(eatenBy.filter((x) => x.kcal > 0).map((x) => x.kcal)),
    fatKg: complete.length ? complete.reduce((s, x) => s + burned(d, x.date).total - x.kcal, 0) / 7700 : null,
    completeDays: complete.length,
    steps: avg(vals('steps')), water: avg(vals('water')), sleep: avg(vals('sleepHours')), energy: avg(vals('energy')),
  };
}

export function insights(d: AppData, date = today()): string[] {
  const plan = dayPlan(d, date);
  const log = d.days[date] ?? {};
  const food = eaten(d, date);
  const hour = new Date().getHours();
  const out: string[] = [];
  if (plan.sick.advice) out.push(plan.sick.advice);
  const phase = cyclePhase(d, date);
  if (phase) out.push(phase.note);
  if (log.sleepHours != null && log.sleepHours < 6.5) out.push('Korte nacht gehad. Trek en vermoeidheid kunnen dan sterker zijn. Een rustige dag is prima.');
  if ((log.water ?? 0) < plan.water * 0.5 && hour >= 14) out.push('Een glas water of kop thee nu is een makkelijke stap.');
  if (food.kcal > 0 && food.protein < plan.protein * 0.5 && hour >= 15) out.push('Eiwit blijft wat achter. Denk aan kwark, eieren, peulvruchten of vis.');
  if (food.kcal < plan.target * 0.4 && hour >= 17) out.push('Je hebt nog weinig gegeten of gelogd. Een volwaardige avondmaaltijd voorkomt vaak grote trek later.');
  if (plan.tired) out.push('Vandaag mag het zachter: een kort rondje of even rekken telt ook.');
  if (!out.length) out.push('Je doet het in je eigen tempo. Eén kleine gewoonte per dag is genoeg.');
  return out;
}
