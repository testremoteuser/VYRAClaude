import { useEffect, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import type { AppData } from '../types';
import { ACTIVITY_FACTOR, bmr, dayPlan, latestWeight, tdee } from '../lib/calc';
import { num, uid } from '../lib/date';
import { update, useData } from '../lib/storage';
import { CollapsibleCard, Modal } from '../components/ui';

function autoGoals(d: AppData) {
  const lost = d.profile!.startWeight - latestWeight(d);
  const bestSteps = Math.max(0, ...Object.values(d.days).map((x) => x.steps ?? 0));
  const waterDays = Object.values(d.days).filter((x) => (x.water ?? 0) >= d.profile!.waterGoal).length;
  const photos = d.meals.filter((m) => m.method === 'foto').length;
  const tier = (id: string, value: number, steps: number[], title: (t: number) => string) => {
    const target = steps.find((s) => value < s) ?? steps.at(-1)!;
    return { id, value: Math.max(0, value), target, title: title(target), reached: steps.filter((s) => value >= s).map((s) => ({ key: `${id}-${s}`, title: title(s) })) };
  };
  return [
    tier('gewicht', lost, [1, 2.5, 5, 10, 15, 20, 25, 30], (t) => `${num(t, 1)} kg lichter`),
    tier('stappen', bestSteps, [3000, 5000, 7500, 10000], (t) => `${num(t)} stappen op een dag`),
    tier('water', waterDays, [3, 7, 14, 30, 100], (t) => `${t} dagen je waterdoel`),
    tier('foto', photos, [1, 5, 20, 50], (t) => `${t} maaltijd(en) met foto`),
  ];
}

export function CelebrationWatcher() {
  const d = useData();
  const fresh = autoGoals(d).flatMap((g) => g.reached).filter((r) => !d.celebrated.includes(r.key));
  const [show, setShow] = useState<string[]>([]);
  const keys = fresh.map((f) => f.key).join();
  useEffect(() => {
    // Niet over een open venster heen tonen.
    if (!keys || show.length || document.querySelector('dialog[open]')) return;
    setShow(fresh.map((f) => f.title));
    update((s) => ({ ...s, celebrated: [...s.celebrated, ...fresh.map((f) => f.key)] }));
  }, [keys]); // eslint-disable-line
  if (!show.length) return null;
  return (
    <Modal title="Een pluim voor jou" onClose={() => setShow([])}>
      {show.map((t) => <p key={t}>{t}. Mooi gedaan.</p>)}
      <button className="btn w-full" onClick={() => setShow([])}>Dank je</button>
    </Modal>
  );
}

export function GoalsView() {
  const d = useData();
  const p = d.profile!;
  const [title, setTitle] = useState('');
  const kg = latestWeight(d);
  const plan = dayPlan(d);
  const rows: [string, string][] = [
    ['Start → Nu → Doel', `${num(p.startWeight, 1)} → ${num(kg, 1)} → ${num(p.targetWeight, 1)} kg`],
    ['Rustverbruik (BMR)', `${num(bmr(p, kg))} kcal`], [`Onderhoud (× ${num(ACTIVITY_FACTOR[p.activityLevel], 3)})`, `${num(tdee(p, kg))} kcal`],
    ['Dagdoel vandaag', `${num(plan.target)} kcal`],
  ];
  return (
    <div className="space-y-3">
      <h1 className="text-3xl">Doelen</h1>
      <section className="card space-y-3">
        <h2 className="text-xl">Mini-doelen</h2>
        {autoGoals(d).map((g) => (
          <div key={g.id} className="text-sm">
            <div className="flex justify-between"><span>{g.title}</span><span className="tabular-nums text-muted">{num(g.value, 1)} / {num(g.target, 1)}</span></div>
            <div className="track"><div style={{ width: `${Math.min(100, (g.value / g.target) * 100)}%`, background: 'var(--color-sage)' }} /></div>
          </div>
        ))}
        {d.miniGoals.map((g) => (
          <div key={g.id} className="flex items-center gap-2 border-t border-line pt-2">
            <button className="choice !px-2" aria-pressed={g.done} aria-label={`${g.title} afvinken`} onClick={() => update((s) => ({ ...s, miniGoals: s.miniGoals.map((x) => (x.id === g.id ? { ...x, done: !x.done } : x)) }))}><Check size={16} /></button>
            <span className={`flex-1 ${g.done ? 'text-subtle line-through' : ''}`}>{g.title}</span>
            <button className="icon-btn" aria-label={`${g.title} verwijderen`} onClick={() => update((s) => ({ ...s, miniGoals: s.miniGoals.filter((x) => x.id !== g.id) }))}><Trash2 size={15} /></button>
          </div>
        ))}
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (title.trim()) update((s) => ({ ...s, miniGoals: [...s.miniGoals, { id: uid(), title: title.trim(), done: false }] })); setTitle(''); }}>
          <input className="input" aria-label="Eigen mini-doel" placeholder="Eigen doel, bijv. 's avonds thee" value={title} onChange={(e) => setTitle(e.target.value)} />
          <button className="btn-soft">Voeg toe</button>
        </form>
      </section>
      <CollapsibleCard id="kcal" sage title="Kcal-berekening" summary={`Dagdoel ${num(plan.target)} kcal`}>
        {rows.map(([l, v]) => <div key={l} className="flex justify-between gap-3 text-sm"><span>{l}</span><span className="tabular-nums">{v}</span></div>)}
        <details className="text-sm">
          <summary className="cursor-pointer py-2 text-muted">Hoe wordt dit berekend?</summary>
          <p>Het rustverbruik komt uit de formule van Mifflin-St Jeor, vermenigvuldigd met een activiteitsfactor. Daar gaat je gekozen tekort vanaf, met een ondergrens zodat het doel niet te laag wordt. VYRA rekent steeds met je nieuwste gewicht: een lichter lichaam verbruikt minder, waardoor afvallen geleidelijk trager gaat (Hall et al., 2011). Formules kunnen er per persoon zomaar 10% naast zitten; je eigen gewichtstrend is de beste controle.</p>
        </details>
      </CollapsibleCard>
    </div>
  );
}
