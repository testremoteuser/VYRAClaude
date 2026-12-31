import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { cyclePhase, dayPlan, eaten, latestWeight, periodStats, tdee, tracksCycle } from '../lib/calc';
import { addDays, lastDays, nl, num, today, toNumber, weekStart } from '../lib/date';
import { exportPdf } from '../lib/pdfExport';
import { update, useData, patchDay } from '../lib/storage';
import type { CyclePattern } from '../types';
import { Choices, CollapsibleCard, Field, toast } from '../components/ui';

type Period = 'week' | 'maand' | 'jaar';
const DAYS: Record<Period, number> = { week: 7, maand: 30, jaar: 365 };

export function OverviewView({ onHealth }: { onHealth: () => void }) {
  const d = useData();
  const p = d.profile!;
  const [period, setPeriod] = useState<Period>('week');
  const [goal, setGoal] = useState<string | null>(null);
  const stats = periodStats(d, lastDays(DAYS[period]));
  const kpi: [string, string][] = [
    ['Gem. gegeten', stats.eaten == null ? '–' : `${num(stats.eaten)} kcal`],
    [stats.fatKg != null && stats.fatKg < 0 ? 'Geschat vet erbij' : 'Geschat vet eraf', stats.fatKg == null ? '–' : `${num(Math.abs(stats.fatKg), 1)} kg`],
    ['Gem. stappen', stats.steps == null ? '–' : num(stats.steps)],
    ['Gem. water', stats.water == null ? '–' : `${num(stats.water)} ml`],
    ['Gem. slaap', stats.sleep == null ? '–' : `${num(stats.sleep, 1)} uur`],
    ['Gem. energie', stats.energy == null ? '–' : `${num(stats.energy, 1)} / 5`],
  ];

  return (
    <div className="space-y-3">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-3xl">Voortgang</h1>
        <button className="btn-soft" onClick={() => exportPdf(d, DAYS[period], period).catch(() => toast('PDF maken lukte niet.'))}><Download size={17} />PDF</button>
      </header>
      <Choices value={period} onChange={setPeriod} options={[['week', 'Week'], ['maand', 'Maand'], ['jaar', 'Jaar']]} />

      <section className="card">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {kpi.map(([l, v]) => <div key={l}><div className="font-display text-2xl tabular-nums">{v}</div><div className="text-xs text-muted">{l}</div></div>)}
        </div>
        <p className="mt-2 text-xs text-muted">Vetverschil: 7.700 kcal ≈ 1 kg, over {stats.completeDays} voldoende gelogde dagen. Een grove schatting.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {goal === null ? <button className="btn-soft" onClick={() => setGoal(String(p.stepGoal))}>Stappendoel {num(p.stepGoal)}</button> : (
            <>
              <input className="input !w-28" inputMode="numeric" aria-label="Stappendoel" value={goal} onChange={(e) => setGoal(e.target.value)} />
              <button className="btn-soft" onClick={() => { const n = toNumber(goal); if (n >= 500 && n <= 40000) { update((s) => ({ ...s, profile: { ...s.profile!, stepGoal: Math.round(n) } })); setGoal(null); } else toast('Kies 500 tot 40.000.'); }}>Bewaar</button>
            </>
          )}
          <button className="min-h-10 text-sm underline" onClick={onHealth}>Gezondheidsdata importeren</button>
        </div>
      </section>

      <IntakeChart period={period} />
      <WeightCard />
      <FluidCard />
      <ReflectionCard />
      {tracksCycle(p) && <CycleAtlas />}
    </div>
  );
}

function IntakeChart({ period }: { period: Period }) {
  const d = useData();
  const p = d.profile!;
  const dates = lastDays(period === 'jaar' ? 365 : DAYS[period]);
  const size = period === 'jaar' ? 30 : period === 'maand' ? 7 : 1;
  const buckets: { label: string; kcal: number }[] = [];
  for (let end = dates.length; end > 0 && buckets.length < 12; end -= size) {
    const part = dates.slice(Math.max(0, end - size), end);
    const v = part.map((x) => eaten(d, x).kcal).filter((x) => x > 0);
    buckets.unshift({ label: size === 1 ? nl(part[0], { weekday: 'short' }) : nl(part[0], size === 30 ? { month: 'short' } : { day: 'numeric', month: 'numeric' }), kcal: v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 });
  }
  const maint = tdee(p, latestWeight(d)), target = dayPlan(d).target;
  const max = Math.max(maint, ...buckets.map((b) => b.kcal)) * 1.1;
  const y = (v: number) => 130 - (v / max) * 130;
  const w = 320 / buckets.length;
  return (
    <CollapsibleCard id="inname" title="Inname" summary={`Onderhoud ${num(maint)} · doel ${num(target)} kcal`}>
      <svg viewBox="0 0 320 148" className="w-full" role="img" aria-label={`Gemiddelde inname per ${size === 1 ? 'dag' : size === 7 ? 'week' : 'maand'}: ${buckets.map((b) => `${b.label} ${num(b.kcal)}`).join(', ')}`}>
        {buckets.map((b, i) => (
          <g key={i}>
            <rect x={i * w + w * 0.2} y={y(b.kcal)} width={w * 0.6} height={130 - y(b.kcal)} rx="3" fill="var(--color-sage-mid)" />
            <text x={i * w + w / 2} y="144" textAnchor="middle" fontSize="9" fill="var(--color-muted)">{b.label}</text>
          </g>
        ))}
        <line x1="0" x2="320" y1={y(maint)} y2={y(maint)} stroke="var(--color-sand)" strokeDasharray="4 4" />
        <line x1="0" x2="320" y1={y(target)} y2={y(target)} stroke="var(--color-blush)" strokeWidth="1.5" />
      </svg>
      <p className="text-xs text-muted">Stippellijn: onderhoud. Roze lijn: doel.</p>
    </CollapsibleCard>
  );
}

function WeightCard() {
  const d = useData();
  const p = d.profile!;
  const [kg, setKg] = useState('');
  const [date, setDate] = useState(today());
  const list = [...d.weights].sort((a, b) => a.date.localeCompare(b.date));
  const now = latestWeight(d);
  const span = p.startWeight - p.targetWeight;
  const progress = span ? Math.max(0, Math.min(1, (p.startWeight - now) / span)) : 0;
  const rising = list.length > 1 && now - list.at(-2)!.kg > 0.2;
  const all = [...list.map((w) => w.kg), p.targetWeight];
  const min = Math.min(...all) - 1, max = Math.max(...all) + 1;
  const first = list[0] ? new Date(list[0].date).getTime() : 0;
  const range = list.length > 1 ? new Date(list.at(-1)!.date).getTime() - first : 1;
  const x = (s: string) => 8 + ((new Date(s).getTime() - first) / range) * 304;
  const y = (v: number) => 112 - ((v - min) / (max - min)) * 104;
  function add() {
    const v = toNumber(kg);
    if (!(v >= 35 && v <= 350)) return toast('Vul een gewicht in tussen 35 en 350 kg.');
    update((s) => ({ ...s, weights: [...s.weights.filter((w) => w.date !== date), { date, kg: v }] }));
    setKg('');
  }
  return (
    <section className="card space-y-3">
      <h2 className="text-xl">Gewichtslijn</h2>
      <svg viewBox="0 0 320 120" className="w-full" role="img" aria-label={`Gewicht nu ${num(now, 1)} kg, streefgewicht ${num(p.targetWeight, 1)} kg`}>
        <line x1="0" x2="320" y1={y(p.targetWeight)} y2={y(p.targetWeight)} stroke="var(--color-blush)" strokeDasharray="4 4" />
        <polyline fill="none" stroke="var(--color-sage)" strokeWidth="2" points={list.map((w) => `${x(w.date)},${y(w.kg)}`).join(' ')} />
        {list.map((w) => <circle key={w.date} cx={x(w.date)} cy={y(w.kg)} r="3" fill="var(--color-sage)" />)}
      </svg>
      <div>
        <div className="flex justify-between text-xs tabular-nums text-muted"><span>Start {num(p.startWeight, 1)}</span><span>Nu {num(now, 1)}</span><span>Doel {num(p.targetWeight, 1)} kg</span></div>
        <div className="track"><div style={{ width: `${progress * 100}%`, background: 'var(--color-sage)' }} /></div>
      </div>
      {rising && <p className="note">Een kleine stijging is heel normaal. Vocht, zout, slaap of je cyclus kunnen zo een kilo schelen. Kijk naar de lijn over weken.</p>}
      <div className="flex gap-2">
        <input className="input" type="date" max={today()} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Datum meting" />
        <input className="input" inputMode="decimal" placeholder="kg" aria-label="Gewicht in kg" value={kg} onChange={(e) => setKg(e.target.value)} />
        <button className="btn-soft" onClick={add}>Voeg toe</button>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer py-2 text-muted">Metingen ({list.length})</summary>
        {[...list].reverse().map((w) => (
          <div key={w.date} className="flex items-center justify-between border-t border-line">
            <span>{nl(w.date)}</span><span className="tabular-nums">{num(w.kg, 1)} kg</span>
            <button className="icon-btn" aria-label={`Meting ${nl(w.date)} verwijderen`} onClick={() => update((s) => ({ ...s, weights: s.weights.filter((m) => m.date !== w.date) }))}><Trash2 size={15} /></button>
          </div>
        ))}
      </details>
    </section>
  );
}

function FluidCard() {
  const d = useData();
  const phase = cyclePhase(d);
  const moods = lastDays(7).filter((x) => d.days[x]?.mood);
  return (
    <CollapsibleCard id="vocht" title="Vocht & schaal" summary="Waarom je gewicht kan schommelen">
      <p className="text-sm">Je weegschaal meet ook water. Zout eten, kort slapen, stress{phase ? ', je cyclus' : ''} en spierpijn kunnen tijdelijk vocht vasthouden. Weeg daarom liefst op hetzelfde moment en kijk naar de trend.</p>
      {phase?.key === 'luteaal' && <p className="note">Je zit in de luteale fase. Iets meer op de weegschaal is dan gebruikelijk.</p>}
      {moods.length > 0 && <ul className="text-sm text-muted">{moods.map((x) => <li key={x}>{nl(x, { weekday: 'long' })}: {d.days[x].mood}</li>)}</ul>}
    </CollapsibleCard>
  );
}

function ReflectionCard() {
  const d = useData();
  const week = weekStart(today());
  const cur = d.reflections.find((r) => r.week === week);
  const [f, setF] = useState({ good: cur?.good ?? '', hard: cur?.hard ?? '', next: cur?.next ?? '' });
  const older = d.reflections.filter((r) => r.week !== week).sort((a, b) => b.week.localeCompare(a.week));
  return (
    <CollapsibleCard id="reflectie" title="Wekelijkse reflectie" summary={cur ? 'Deze week bewaard' : 'Even terugkijken'}>
      {([['good', 'Wat ging fijn?'], ['hard', 'Wat was lastig?'], ['next', 'Eén klein ding voor volgende week']] as const).map(([k, l]) => (
        <Field key={k} label={l}><textarea className="input" rows={2} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
      ))}
      <button className="btn" onClick={() => { update((s) => ({ ...s, reflections: [...s.reflections.filter((r) => r.week !== week), { week, ...f }] })); toast('Reflectie bewaard.'); }}>Bewaren</button>
      {older.map((r) => (
        <div key={r.week} className="flex gap-2 border-t border-line pt-2 text-sm">
          <div className="flex-1"><b>Week van {nl(r.week)}</b><p>{[r.good, r.hard, r.next].filter(Boolean).join(' · ')}</p></div>
          <button className="icon-btn" aria-label="Reflectie verwijderen" onClick={() => update((s) => ({ ...s, reflections: s.reflections.filter((x) => x.week !== r.week) }))}><Trash2 size={15} /></button>
        </div>
      ))}
    </CollapsibleCard>
  );
}

function CycleAtlas() {
  const d = useData();
  const p = d.profile!;
  const phase = cyclePhase(d);
  const len = p.cycleLength;
  const day = phase && !phase.late ? phase.day : null;
  const angle = (n: number) => ((n / len) * 360 - 90) * (Math.PI / 180);
  const arc = (from: number, to: number, color: string) => {
    const a = angle(from), b = angle(to);
    return <path d={`M ${60 + 48 * Math.cos(a)} ${60 + 48 * Math.sin(a)} A 48 48 0 ${to - from > len / 2 ? 1 : 0} 1 ${60 + 48 * Math.cos(b)} ${60 + 48 * Math.sin(b)}`} stroke={color} strokeWidth="12" fill="none" />;
  };
  const ovu = len - 14;
  const curve = (fn: (t: number) => number, color: string) => <polyline fill="none" stroke={color} strokeWidth="2" points={Array.from({ length: len + 1 }, (_, t) => `${(t / len) * 300},${70 - fn(t) * 60}`).join(' ')} />;
  const g = (t: number, mid: number, w: number) => Math.exp(-(((t - mid) / w) ** 2));
  const start = () => {
    update((s) => ({ ...s, periodStarts: [...new Set([...s.periodStarts, today()])].sort() }));
    toast('Nieuwe menstruatie gelogd.');
  };
  return (
    <CollapsibleCard id="cyclus" title="Cyclusatlas" summary={phase ? `${phase.label} · dag ${phase.day}` : 'Log je laatste menstruatie'}>
      <svg viewBox="0 0 120 120" className="mx-auto w-44" role="img" aria-label={phase ? `Cyclusdag ${phase.day} van ${len}` : 'Cycluswiel'}>
        {arc(0, 5, 'var(--color-blush)')}{arc(5, ovu - 2, 'var(--color-sage-mid)')}{arc(ovu - 2, ovu + 1, 'var(--color-sand)')}{arc(ovu + 1, len - 0.01, 'var(--color-water)')}
        {day && <circle cx={60 + 48 * Math.cos(angle(day - 0.5))} cy={60 + 48 * Math.sin(angle(day - 0.5))} r="7" fill="var(--color-surface)" stroke="var(--color-ink)" strokeWidth="2" />}
        <text x="60" y="65" textAnchor="middle" fontSize="18" fill="var(--color-ink)">{day ?? '–'}</text>
      </svg>
      {p.cyclePattern !== 'anticonceptie' && (
        <>
          <svg viewBox="0 0 300 80" className="w-full" role="img" aria-label="Schematisch verloop van oestrogeen en progesteron">
            {curve((t) => 0.1 + 0.85 * g(t, ovu - 1, 3) + 0.4 * g(t, ovu + 7, 5), 'var(--color-blush-ink)')}
            {curve((t) => 0.08 + 0.8 * g(t, ovu + 7, 4.5), 'var(--color-sage)')}
            {day && <line x1={(day / len) * 300} x2={(day / len) * 300} y1="0" y2="75" stroke="var(--color-subtle)" strokeDasharray="3 3" />}
          </svg>
          <p className="text-xs text-muted">Schematisch, niet gemeten: roze oestrogeen, groen progesteron. Niet geschikt om zwangerschap te voorkomen of te plannen.</p>
        </>
      )}
      {phase && <p className="text-sm">{phase.note}</p>}
      <button className="btn" onClick={start}>Menstruatie begon vandaag</button>
      <Field label="Of op een andere datum"><input className="input" type="date" max={today()} min={addDays(today(), -120)} onChange={(e) => e.target.value && update((s) => ({ ...s, periodStarts: [...new Set([...s.periodStarts, e.target.value])].sort() }))} /></Field>
      {d.periodStarts.slice(-4).reverse().map((s) => (
        <div key={s} className="flex items-center justify-between border-t border-line text-sm"><span>Start {nl(s)}</span><button className="icon-btn" aria-label={`Start ${nl(s)} verwijderen`} onClick={() => update((x) => ({ ...x, periodStarts: x.periodStarts.filter((y) => y !== s) }))}><Trash2 size={15} /></button></div>
      ))}
      <Field label="Patroon"><Choices<CyclePattern> value={p.cyclePattern} onChange={(v) => update((s) => ({ ...s, profile: { ...s.profile!, cyclePattern: v } }))} options={[['regelmatig', 'Regelmatig'], ['onregelmatig', 'Onregelmatig'], ['anticonceptie', 'Anticonceptie'], ['geen_cyclus', 'Geen cyclus']]} /></Field>
      <Field label="Handmatig signaal vandaag"><Choices value={d.days[today()]?.signals?.[0]} onChange={(v) => patchDay(today(), { signals: [v] })} options={['krampen', 'PMS-trek', 'opgeblazen', 'koud', 'stabiel']} /></Field>
    </CollapsibleCard>
  );
}
