const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const parse = (s: string) => new Date(`${s}T12:00:00`);
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
export const lastDays = (n: number) => Array.from({ length: n }, (_, i) => addDays(today(), i - n + 1));
export const nl = (s: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => parse(s).toLocaleDateString('nl-NL', opts);
export const weekStart = (s: string) => addDays(s, -((parse(s).getDay() + 6) % 7));
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
export const num = (v: number, digits = 0) => v.toLocaleString('nl-NL', { maximumFractionDigits: digits });
/** Accepteert zowel 70,5 als 70.5 */
export const toNumber = (s: string) => { const n = Number(s.replace(',', '.').trim()); return s.trim() && Number.isFinite(n) ? n : NaN; };
