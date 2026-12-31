// Import van Samsung Health- en Google Fit (Takeout)-exports. Alles gebeurt in de browser.
import { unzipSync, strFromU8 } from 'fflate';
import { iso } from './date';

export interface HealthDay { steps?: number; kcal?: number; sleepHours?: number; heartRate?: number }
export interface Workout { key: string; date: string; time: string; kind: string; minutes: number; kcal: number }
export interface HealthImport { days: Record<string, HealthDay>; workouts: Workout[]; files: number }

export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const head = clean.slice(0, 2000);
  const sep = head.split(';').length > head.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) { if (c === '"') { if (clean[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const toDate = (v: string): Date | null => {
  if (!v) return null;
  const s = v.trim();
  const d = /^\d{11,}$/.test(s) ? new Date(Number(s)) : /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T12:00:00`) : new Date(s.replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? null : d;
};
const n = (s?: string) => Number(String(s ?? '').replace(',', '.')) || 0;
const hhmm = (d: Date) => d.toTimeString().slice(0, 5);
const SAMSUNG_TYPES: Record<string, string> = { '1001': 'Wandelen', '1002': 'Hardlopen', '11007': 'Fietsen', '14001': 'Zwemmen', '10007': 'Krachttraining' };

function addCsv(name: string, text: string, out: HealthImport) {
  let rows = parseCsv(text);
  if (rows[0]?.[0]?.startsWith('com.samsung')) rows = rows.slice(1);
  const header = rows.shift()?.map((h) => h.trim().toLowerCase()) ?? [];
  const col = (...names: string[]) => header.findIndex((h) => names.some((x) => h === x || h.endsWith(`.${x}`)));
  const file = name.toLowerCase();
  const day = (d: string) => (out.days[d] ??= {});
  const stepsCol = col('step_count', 'step count', 'aantal stappen', 'stappen', 'steps');
  const dateCol = col('day_time', 'date', 'datum');
  const startCol = col('start_time', 'starttijd');
  let used = false;

  if (file.includes('sleep')) {
    const endCol = col('end_time');
    for (const r of rows) {
      const a = toDate(r[startCol]), b = toDate(r[endCol]);
      if (!a || !b) continue;
      const h = (b.getTime() - a.getTime()) / 3600000;
      if (h > 0 && h < 20) { const x = day(iso(b)); x.sleepHours = Math.min(20, (x.sleepHours ?? 0) + h); used = true; }
    }
  } else if (file.includes('heart_rate') || file.includes('heart rate')) {
    const hr = col('heart_rate');
    const acc: Record<string, number[]> = {};
    for (const r of rows) { const a = toDate(r[startCol]); if (a && n(r[hr]) > 30) (acc[iso(a)] ??= []).push(n(r[hr])); }
    for (const [d, v] of Object.entries(acc)) { day(d).heartRate = Math.round(v.reduce((s, x) => s + x, 0) / v.length); used = true; }
  } else if (file.includes('exercise') && !file.includes('weather')) {
    const dur = col('duration'), kcal = col('calorie'), type = col('exercise_type');
    for (const r of rows) {
      const a = toDate(r[startCol]);
      const minutes = Math.round(n(r[dur]) / 60000);
      if (a && minutes > 0) { out.workouts.push({ key: `s-${a.getTime()}`, date: iso(a), time: hhmm(a), kind: SAMSUNG_TYPES[r[type]] ?? 'Overig', minutes, kcal: Math.round(n(r[kcal])) }); used = true; }
    }
  } else if (stepsCol >= 0 && dateCol >= 0) {
    const kcal = col('calories (kcal)', 'calorie', 'calorieën (kcal)'), hr = col('average heart rate (bpm)', 'gemiddelde hartslag (bpm)');
    const perDay: Record<string, HealthDay> = {};
    for (const r of rows) {
      const a = toDate(r[dateCol]);
      if (!a) continue;
      // Samsung bewaart dagen als middernacht UTC; meerdere bronnen per dag: neem de hoogste.
      const key = /^\d{11,}$/.test(r[dateCol]) ? a.toISOString().slice(0, 10) : iso(a);
      const x = (perDay[key] ??= {});
      x.steps = Math.max(x.steps ?? 0, Math.round(n(r[stepsCol])));
      if (kcal >= 0 && n(r[kcal])) x.kcal = Math.max(x.kcal ?? 0, Math.round(n(r[kcal])));
      if (hr >= 0 && n(r[hr])) x.heartRate = Math.round(n(r[hr]));
    }
    for (const [d, v] of Object.entries(perDay)) { Object.assign(day(d), v); used = true; }
  }
  if (used) out.files++;
}

function addJson(text: string, out: HealthImport) {
  let j: unknown;
  try { j = JSON.parse(text); } catch { return; }
  const list = (Array.isArray(j) ? j : [j]) as Record<string, any>[];
  let used = false;
  for (const e of list) {
    if (!e || typeof e !== 'object') continue;
    if (e.fitnessActivity && e.startTime && e.endTime) {
      const a = toDate(e.startTime), b = toDate(e.endTime);
      if (!a || !b) continue;
      const minutes = Math.round((b.getTime() - a.getTime()) / 60000);
      if (String(e.fitnessActivity).includes('sleep')) (out.days[iso(b)] ??= {}).sleepHours = minutes / 60;
      else {
        const kcal = e.aggregate?.find((x: any) => x.metricName === 'com.google.calories.expended')?.floatValue ?? 0;
        const map: Record<string, string> = { walking: 'Wandelen', running: 'Hardlopen', biking: 'Fietsen', swimming: 'Zwemmen', strength_training: 'Krachttraining', yoga: 'Yoga' };
        out.workouts.push({ key: `g-${a.getTime()}`, date: iso(a), time: hhmm(a), kind: map[e.fitnessActivity] ?? 'Overig', minutes, kcal: Math.round(kcal) });
      }
      used = true;
    } else if (e.date && (e.steps || e.sleepHours || e.heartRate || e.kcal)) {
      const a = toDate(String(e.date));
      if (a) { Object.assign((out.days[iso(a)] ??= {}), { ...(e.steps && { steps: n(e.steps) }), ...(e.kcal && { kcal: n(e.kcal) }), ...(e.sleepHours && { sleepHours: n(e.sleepHours) }), ...(e.heartRate && { heartRate: n(e.heartRate) }) }); used = true; }
    }
  }
  if (used) out.files++;
}

const RELEVANT = /(pedometer|step_daily|sleep|heart.?rate|exercise|daily activity metrics|dagelijkse activiteit|all sessions|alle sessies).*\.(csv|json)$/i;

export async function importHealth(file: File): Promise<HealthImport> {
  if (file.size > 300 * 1024 * 1024) throw new Error('Dit bestand is groter dan 300 MB. Maak een export met alleen de gezondheidsgegevens.');
  const out: HealthImport = { days: {}, workouts: [], files: 0 };
  const handle = (name: string, text: string) => (name.toLowerCase().endsWith('.json') ? addJson(text, out) : addCsv(name, text, out));
  if (file.name.toLowerCase().endsWith('.zip')) {
    const entries = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: (f) => RELEVANT.test(f.name) && f.originalSize < 30 * 1024 * 1024 });
    // Dagtotalen (Samsung: day_summary) als laatste verwerken, zodat die voorrang hebben.
    for (const name of Object.keys(entries).sort((a, b) => Number(a.includes('day_summary')) - Number(b.includes('day_summary')))) handle(name, strFromU8(entries[name]));
  } else handle(file.name, await file.text());
  if (!out.files) throw new Error('Geen stappen, slaap, hartslag of trainingen herkend in dit bestand.');
  return out;
}
