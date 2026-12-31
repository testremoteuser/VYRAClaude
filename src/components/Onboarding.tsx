import { useState } from 'react';
import type { ActivityLevel, CyclePattern, Profile, Sex } from '../types';
import { MAX_DEFICIT, minHealthyWeight } from '../lib/calc';
import { today, toNumber } from '../lib/date';
import { update, getData } from '../lib/storage';
import { Choices, Field } from './ui';

export function ProfileForm({ onDone }: { onDone: () => void }) {
  const data = getData();
  const p = data.profile;
  const [f, setF] = useState({
    name: p?.name ?? '', age: String(p?.age ?? ''), heightCm: String(p?.heightCm ?? ''), startWeight: String(p?.startWeight ?? ''),
    targetWeight: String(p?.targetWeight ?? ''), deficit: String(p?.deficit ?? 400), stepGoal: String(p?.stepGoal ?? 6000),
    waterGoal: String(p?.waterGoal ?? 2000), cycleLength: String(p?.cycleLength ?? 28), lastPeriod: data.periodStarts.at(-1) ?? '',
  });
  const [sex, setSex] = useState<Sex>(p?.sex ?? 'vrouw');
  const [level, setLevel] = useState<ActivityLevel>(p?.activityLevel ?? 'licht');
  const [pattern, setPattern] = useState<CyclePattern>(p?.cyclePattern ?? 'regelmatig');
  const [error, setError] = useState('');

  const input = (key: keyof typeof f, label: string, mode: 'decimal' | 'numeric' | 'text' = 'numeric') => (
    <Field label={label}><input className="input" inputMode={mode} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></Field>
  );

  function save() {
    const v = Object.fromEntries(Object.entries(f).map(([k, s]) => [k, toNumber(s)])) as Record<string, number>;
    const bad = !f.name.trim() ? 'Vul je naam in.'
      : !(v.age >= 18 && v.age <= 100) ? 'VYRA is bedoeld voor volwassenen van 18 tot en met 100 jaar.'
      : !(v.heightCm >= 120 && v.heightCm <= 230) ? 'Vul een lengte in tussen 120 en 230 cm.'
      : !(v.startWeight >= 35 && v.startWeight <= 350) || !(v.targetWeight >= 35 && v.targetWeight <= 350) ? 'Vul een gewicht in tussen 35 en 350 kg.'
      : v.targetWeight < minHealthyWeight(v.heightCm) ? `Bij jouw lengte is ${minHealthyWeight(v.heightCm)} kg de ondergrens van een gezond gewicht. Kies een streefgewicht daarboven, of bespreek het met je huisarts.`
      : !(v.deficit >= 0 && v.deficit <= MAX_DEFICIT) ? `Kies een dagelijks tekort tussen 0 en ${MAX_DEFICIT} kcal.`
      : !(v.stepGoal >= 500 && v.stepGoal <= 40000) ? 'Kies een stappendoel tussen 500 en 40.000.'
      : !(v.waterGoal >= 1000 && v.waterGoal <= 4000) ? 'Kies een waterdoel tussen 1000 en 4000 ml.'
      : sex !== 'man' && pattern !== 'geen_cyclus' && !(v.cycleLength >= 20 && v.cycleLength <= 45) ? 'Kies een cyclusduur tussen 20 en 45 dagen.'
      : '';
    if (bad) return setError(bad);
    const profile: Profile = {
      name: f.name.trim(), sex, age: v.age, heightCm: v.heightCm, startWeight: v.startWeight, targetWeight: v.targetWeight,
      activityLevel: level, deficit: v.deficit, stepGoal: v.stepGoal, waterGoal: v.waterGoal,
      cycleLength: v.cycleLength || 28, cyclePattern: sex === 'man' ? 'geen_cyclus' : pattern,
    };
    update((s) => ({
      ...s, profile,
      weights: s.weights.length ? s.weights : [{ date: today(), kg: v.startWeight }],
      periodStarts: sex !== 'man' && f.lastPeriod && !s.periodStarts.includes(f.lastPeriod) ? [...s.periodStarts, f.lastPeriod].sort() : s.periodStarts,
    }));
    onDone();
  }

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
      {input('name', 'Naam', 'text')}
      <Field label="Geslacht"><Choices value={sex} onChange={setSex} options={[['vrouw', 'Vrouw'], ['man', 'Man'], ['anders', 'Anders']]} /></Field>
      <div className="grid grid-cols-2 gap-3">
        {input('age', 'Leeftijd')}{input('heightCm', 'Lengte (cm)')}
        {input('startWeight', 'Startgewicht (kg)', 'decimal')}{input('targetWeight', 'Streefgewicht (kg)', 'decimal')}
      </div>
      <Field label="Hoe beweeg je meestal?"><Choices value={level} onChange={setLevel} options={[['thuis', 'Vooral thuis'], ['licht', 'Licht actief'], ['matig', 'Matig actief'], ['actief', 'Actief']]} /></Field>
      {input('deficit', 'Dagelijks kcal-tekort (400–500 is rustig en haalbaar)')}
      <div className="grid grid-cols-2 gap-3">{input('stepGoal', 'Stappendoel')}{input('waterGoal', 'Waterdoel (ml)')}</div>
      {sex !== 'man' && (
        <>
          <Field label="Cyclus"><Choices value={pattern} onChange={setPattern} options={[['regelmatig', 'Regelmatig'], ['onregelmatig', 'Onregelmatig'], ['anticonceptie', 'Anticonceptie'], ['geen_cyclus', 'Geen cyclus']]} /></Field>
          {pattern !== 'geen_cyclus' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Laatste menstruatie begon"><input type="date" className="input" max={today()} value={f.lastPeriod} onChange={(e) => setF({ ...f, lastPeriod: e.target.value })} /></Field>
              {input('cycleLength', 'Cyclusduur (dagen)')}
            </div>
          )}
        </>
      )}
      {error && <p role="alert" className="note">{error}</p>}
      <button className="btn w-full">{p ? 'Opslaan' : 'Beginnen'}</button>
    </form>
  );
}

export function Onboarding() {
  return (
    <main className="mx-auto max-w-lg px-4 py-8">
      <h1 className="text-5xl tracking-widest">VYRA</h1>
      <p className="mb-6 font-display text-xl text-muted">Your body. Your journey.</p>
      <p className="mb-4 text-sm text-muted">Een paar vragen, in je eigen tempo. Alles blijft op dit apparaat. VYRA geeft geen medisch advies; ben je zwanger, geef je borstvoeding, heb je een aandoening of gebruik je medicijnen, overleg dan eerst met je huisarts of diëtist voordat je minder gaat eten.</p>
      <div className="card"><ProfileForm onDone={() => window.scrollTo(0, 0)} /></div>
    </main>
  );
}
