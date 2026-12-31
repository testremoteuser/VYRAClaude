import { useState } from 'react';
import { Footprints, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Activity, Meal, Sickness } from '../types';
import { burned, cyclePhase, dayPlan, eaten, insights, mealsOn, SICKNESS, sumItems } from '../lib/calc';
import { nl, num, toNumber, today } from '../lib/date';
import { patchDay, update, useData } from '../lib/storage';
import type { StepCounter } from '../hooks/useStepCounter';
import { Bar, Choices, CollapsibleCard, Field, toast } from '../components/ui';
import { ActivityModal } from '../components/ActivityModal';
import { MealEditor } from '../components/MealEditor';

const MOODS = ['overprikkeld', 'moe', 'neerslachtig', 'onrustig', 'prima', 'energiek'];
const SIGNALS = ['krampen', 'PMS-trek', 'opgeblazen', 'koud', 'slecht geslapen', 'stabiel'];

export function TodayView({ steps, onAddMeal }: { steps: StepCounter; onAddMeal: () => void }) {
  const d = useData();
  const date = today();
  const p = d.profile!;
  const log = d.days[date] ?? {};
  const plan = dayPlan(d, date);
  const food = eaten(d, date);
  const out = burned(d, date);
  const phase = cyclePhase(d, date);
  const rest = Math.round(plan.target + out.steps + out.activity - food.kcal);
  const meals = mealsOn(d, date);
  const acts = d.activities.filter((a) => a.date === date);
  const [activity, setActivity] = useState<Activity | 'new' | null>(null);
  const [meal, setMeal] = useState<Meal | null>(null);
  const [manualSteps, setManualSteps] = useState('');
  const [manualWater, setManualWater] = useState('');
  const water = (ml: number) => patchDay(date, (x) => ({ water: Math.max(0, (x.water ?? 0) + ml) }));

  return (
    <div className="space-y-3">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Dag {p.name}</h1>
          <p className="text-sm text-muted">{nl(date, { weekday: 'long', day: 'numeric', month: 'long' })}{phase && ` · ${phase.label} (dag ${phase.day}${phase.uncertain ? ', schatting' : ''})`}</p>
        </div>
        <button className="btn shrink-0" onClick={onAddMeal}><Plus size={18} />Maaltijd</button>
      </header>

      <section className="card">
        <h2 className="text-xl">Energie</h2>
        <div className="my-3 grid grid-cols-3 text-center">
          {[['Gegeten', food.kcal], ['Verbruikt', out.total], [rest >= 0 ? 'Nog ruimte' : 'Boven doel', Math.abs(rest)]].map(([l, v]) => (
            <div key={l}><div className="font-display text-3xl tabular-nums">{num(v as number)}</div><div className="text-xs text-muted">{l} (kcal)</div></div>
          ))}
        </div>
        <div className="space-y-2">
          <Bar label="Eiwit" value={food.protein} max={plan.protein} unit="g" />
          <Bar label="Koolhydraten" value={food.carbs} max={plan.carbs} unit="g" color="var(--color-sand)" />
          <Bar label="Vet" value={food.fat} max={plan.fat} unit="g" color="var(--color-blush)" />
          <Bar label="Vezels" value={food.fiber} max={plan.fiber} unit="g" color="var(--color-sage-mid)" />
        </div>
      </section>

      <section className="card space-y-2">
        <Bar label="Water" value={log.water ?? 0} max={plan.water} unit="ml" color="var(--color-water)" />
        <div className="flex flex-wrap gap-2">
          <button className="btn-soft" onClick={() => water(250)}>+250 ml</button>
          <button className="btn-soft" onClick={() => water(500)}>+500 ml</button>
          <input className="input !w-28" inputMode="numeric" aria-label="Aantal ml aanpassen" placeholder="± ml" value={manualWater} onChange={(e) => setManualWater(e.target.value)} />
          <button className="btn-soft" onClick={() => { const n = toNumber(manualWater); if (n) water(n); setManualWater(''); }}>Aanpassen</button>
        </div>
      </section>

      <section className="card space-y-3">
        <Bar label="Stappen" value={log.steps ?? 0} max={plan.steps} unit="" />
        <div className="flex flex-wrap items-center gap-2">
          <button className={steps.active ? 'btn' : 'btn-soft'} onClick={() => (steps.active ? steps.stop() : void steps.start())}><Footprints size={18} />{steps.active ? 'Stop tellen' : 'Start autostappen'}</button>
          <button className="btn-soft" onClick={() => setActivity('new')}><Plus size={18} />Activiteit</button>
        </div>
        {steps.warning && <p className="note">{steps.warning}</p>}
        <details>
          <summary className="min-h-10 cursor-pointer py-2 text-sm text-muted">Stappen instellen</summary>
          <div className="space-y-2">
            <Field label="Gevoeligheid"><Choices value={steps.sensitivity} onChange={steps.setSensitivity} options={[['gevoelig', 'Gevoelig'], ['normaal', 'Normaal'], ['stevig', 'Stevig']]} /></Field>
            <div className="flex gap-2">
              <input className="input" inputMode="numeric" aria-label="Totaal aantal stappen vandaag" placeholder="Totaal vandaag" value={manualSteps} onChange={(e) => setManualSteps(e.target.value)} />
              <button className="btn-soft" onClick={() => { const n = toNumber(manualSteps); if (n >= 0 && n < 100000) { patchDay(date, { steps: Math.round(n) }); setManualSteps(''); } }}>Zet</button>
            </div>
          </div>
        </details>
      </section>

      <CollapsibleCard id="ziekte" title="Ziektemodus" summary={SICKNESS[log.sickness ?? 'geen'].label}>
        <Choices<Sickness> value={log.sickness ?? 'geen'} onChange={(s) => patchDay(date, { sickness: s })} options={(Object.keys(SICKNESS) as Sickness[]).map((k) => [k, SICKNESS[k].label])} />
        {log.sickness === 'koorts' && (
          <Field label="Temperatuur (°C, optioneel)"><input className="input" type="number" step="0.1" min="35" max="43" value={log.temperature ?? ''} onChange={(e) => patchDay(date, { temperature: e.target.value ? Number(e.target.value) : undefined })} /></Field>
        )}
        {(log.temperature ?? 0) >= 40 && log.sickness === 'koorts' && <p className="note">Bij 40 °C of hoger is het verstandig de huisarts te bellen.</p>}
        {plan.sick.advice && <p className="text-sm">{plan.sick.advice}</p>}
      </CollapsibleCard>

      <CollapsibleCard id="slaap" title="Slaap & energie" summary={log.sleepHours != null ? `${num(log.sleepHours, 1)} uur · energie ${log.energy ?? '–'}/5` : 'Nog niet ingevuld'}>
        <Field label="Slaapduur (uren)"><input className="input" type="number" step="0.25" min="0" max="18" value={log.sleepHours ?? ''} onChange={(e) => patchDay(date, { sleepHours: e.target.value ? Number(e.target.value) : undefined })} /></Field>
        <Field label="Slaapkwaliteit"><Choices value={log.sleepQuality} onChange={(v) => patchDay(date, { sleepQuality: v })} options={[1, 2, 3, 4, 5]} /></Field>
        <Field label="Energie"><Choices value={log.energy} onChange={(v) => patchDay(date, { energy: v })} options={[1, 2, 3, 4, 5]} /></Field>
      </CollapsibleCard>

      <CollapsibleCard id="gevoel" title="Hoe voel je je vandaag?" summary={log.mood ?? 'Kies wat past'}>
        <Choices value={log.mood} onChange={(m) => patchDay(date, { mood: m })} options={MOODS} />
        {phase && (
          <div className="flex flex-wrap gap-2">
            {SIGNALS.map((s) => (
              <button key={s} className="choice" aria-pressed={log.signals?.includes(s) ?? false} onClick={() => patchDay(date, (x) => ({ signals: x.signals?.includes(s) ? x.signals.filter((y) => y !== s) : [...(x.signals ?? []), s] }))}>{s}</button>
            ))}
          </div>
        )}
        {(log.mood || log.signals?.length) && (
          <div className="note">
            <b>Jouw milde dagplan</b>
            <p>Eten: {plan.tired ? 'warm en regelmatig, bijvoorbeeld soep, havermout of stamppot met extra groente.' : 'drie maaltijden met eiwit en groente, plus iets lekkers als je wilt.'}</p>
            <p>Bewegen: {log.mood === 'overprikkeld' || log.mood === 'onrustig' ? 'een stil rondje buiten of rustige yoga.' : plan.tired ? 'kort wandelen of rekken is genoeg.' : 'een stevige wandeling, fietsen of kracht als je zin hebt.'}</p>
            <p>Stappendoel vandaag: {num(plan.steps)}.</p>
          </div>
        )}
      </CollapsibleCard>

      <CollapsibleCard id="gelogd" title="Gelogd vandaag" summary={`${meals.length} maaltijden · ${acts.length} activiteiten`}>
        {!meals.length && !acts.length && <p className="text-sm text-muted">Nog niets gelogd.</p>}
        {meals.map((m) => (
          <Row key={m.id} title={m.name} sub={`${m.time} · ${m.type} · ${num(sumItems(m.items).kcal)} kcal`} onEdit={() => setMeal(m)} onDelete={() => { update((s) => ({ ...s, meals: s.meals.filter((x) => x.id !== m.id) })); toast('Maaltijd verwijderd.'); }} />
        ))}
        {acts.map((a) => (
          <Row key={a.id} title={a.kind} sub={`${a.time} · ${a.minutes} min · ${a.kcal} kcal`} onEdit={() => setActivity(a)} onDelete={() => { update((s) => ({ ...s, activities: s.activities.filter((x) => x.id !== a.id) })); toast('Activiteit verwijderd.'); }} />
        ))}
      </CollapsibleCard>

      <CollapsibleCard id="coach" title="Voor jou vandaag" summary={insights(d)[0]}>
        {insights(d).map((t) => <p key={t} className="text-sm">{t}</p>)}
      </CollapsibleCard>

      {activity && <ActivityModal edit={activity === 'new' ? undefined : activity} onClose={() => setActivity(null)} />}
      {meal && <MealEditor meal={meal} onClose={() => setMeal(null)} />}
    </div>
  );
}

function Row({ title, sub, onEdit, onDelete }: { title: string; sub: string; onEdit: () => void; onDelete: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <div className="flex items-center gap-2 border-t border-line pt-2">
      <div className="min-w-0 flex-1"><div className="truncate">{title}</div><div className="text-xs text-muted tabular-nums">{sub}</div></div>
      <button className="icon-btn" aria-label={`${title} bewerken`} onClick={onEdit}><Pencil size={16} /></button>
      {sure ? <button className="btn-soft" autoFocus onBlur={() => setSure(false)} onClick={onDelete}>Zeker?</button>
        : <button className="icon-btn" aria-label={`${title} verwijderen`} onClick={() => setSure(true)}><Trash2 size={16} /></button>}
    </div>
  );
}
