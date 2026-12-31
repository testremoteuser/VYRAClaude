import { useState } from 'react';
import { Barcode, BookOpen, Camera, Pencil, Search, Trash2 } from 'lucide-react';
import type { Meal } from '../types';
import { dayPlan, eaten, mealsOn, sumItems } from '../lib/calc';
import { num, today } from '../lib/date';
import { microTotals, MICRO_REF } from '../lib/food';
import { FOODS } from '../lib/localFoodDb';
import { update, useData } from '../lib/storage';
import { Bar, CollapsibleCard } from '../components/ui';
import { MealEditor, newMeal } from '../components/MealEditor';
import { MealPhotoModal } from '../components/MealPhotoModal';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { ManualModal, ProductSearchModal } from '../components/SearchModals';
import { RecipeImportModal } from '../components/RecipeImportModal';

const SNACKS: [string, string, [string, number][]][] = [
  ['Warme appel met kwark', 'Zacht, zoet en vullend', [['Appel', 135], ['Magere kwark', 150]]],
  ['Havermout met banaan', 'Warm en rustgevend', [['Havermout droog', 35], ['Halfvolle melk', 200], ['Banaan', 60]]],
  ['Kop groentesoep met cracker', 'Hartig en warm', [['Groentesoep', 300], ['Cracker volkoren', 12]]],
  ['Popcorn en thee', 'Knabbelen met veel volume', [['Popcorn naturel', 20], ['Thee zonder suiker', 250]]],
  ['Yoghurt met noten', 'Eiwit voor de avond', [['Griekse yoghurt 10%', 100], ['Walnoten', 10]]],
];

export function NutritionTargetsCard() {
  const d = useData();
  const plan = dayPlan(d);
  const food = eaten(d, today());
  const { total, estimated } = microTotals(mealsOn(d, today()).flatMap((m) => m.items));
  const coverage = (keys: string[]) => Math.round(MICRO_REF.filter((r) => keys.includes(r.key)).reduce((s, r) => s + Math.min(1, (total[r.key] ?? 0) / r.ref), 0) / keys.length * 100);
  const all = coverage(MICRO_REF.filter((r) => r.key !== 'sodium').map((r) => r.key));
  return (
    <CollapsibleCard id="voedingsdoelen" title="Macro- & micronutriënten" summary={`${num(food.kcal)} van ${num(plan.target)} kcal · dekking ${all}%`}>
      <h3 className="text-lg">Macrodoelen</h3>
      <Bar label="Energie" value={food.kcal} max={plan.target} unit="kcal" />
      <Bar label="Eiwit" value={food.protein} max={plan.protein} unit="g" />
      <Bar label="Netto koolhydraten" value={food.carbs} max={plan.carbs} unit="g" color="var(--color-sand)" />
      <Bar label="Vet" value={food.fat} max={plan.fat} unit="g" color="var(--color-blush)" />
      <Bar label="Vezels" value={food.fiber} max={plan.fiber} unit="g" />
      <Bar label="Suikers (richtwaarde max.)" value={food.sugar} max={90} unit="g" color="var(--color-sand)" />
      <Bar label="Verzadigd vet (max.)" value={food.satFat} max={Math.round((plan.target * 0.1) / 9)} unit="g" color="var(--color-blush)" />
      <Bar label="Zout (max.)" value={food.salt} max={6} unit="g" color="var(--color-water)" />
      <h3 className="text-lg">Vitamines & mineralen</h3>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        {MICRO_REF.map((r) => <Bar key={r.key} label={r.label} value={total[r.key] ?? 0} max={r.ref} unit={r.unit} color={r.key === 'sodium' ? 'var(--color-water)' : 'var(--color-sage-mid)'} />)}
      </div>
      <h3 className="text-lg">Scores</h3>
      <Bar label="Dekking alle doelen" value={all} max={100} unit="%" />
      <Bar label="Immuun & herstel" value={coverage(['vitA', 'vitC', 'vitD', 'zinc', 'iron', 'folate', 'vitB6', 'vitB12'])} max={100} unit="%" />
      <p className="text-xs text-muted">Referentie-innames volgens EU-etikettering; natrium is een maximum. {estimated > 0 && `Voor ${estimated} ingrediënt(en) zijn micronutriënten geschat. `}Dit is een indicatie, geen meting van een tekort. De Gezondheidsraad adviseert sommige groepen extra vitamine D of foliumzuur.</p>
    </CollapsibleCard>
  );
}

export type AddMethod = 'foto' | 'code' | 'zoek' | 'recept' | 'hand';

export function FoodView({ initial, onConsumed }: { initial: boolean; onConsumed: () => void }) {
  const d = useData();
  const [open, setOpen] = useState<AddMethod | null>(null);
  const [draft, setDraft] = useState<Meal | null>(null);
  const meals = mealsOn(d, today());
  const result = (m: Meal) => { setOpen(null); setDraft(m); };
  const close = () => setOpen(null);
  const methods: [AddMethod, string, typeof Camera][] = [['foto', 'Foto herkennen', Camera], ['code', 'Streepjescode', Barcode], ['zoek', 'Product zoeken', Search], ['recept', 'Recept importeren', BookOpen], ['hand', 'Handmatig', Pencil]];

  return (
    <div className="space-y-3">
      <h1 className="text-3xl">Voeding</h1>
      <section className={`card ${initial ? 'ring-2 ring-sage' : ''}`} onClick={onConsumed}>
        <h2 className="mb-2 text-xl">Maaltijd toevoegen</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {methods.map(([key, label, Icon]) => <button key={key} className="btn-soft justify-start" onClick={() => setOpen(key)}><Icon size={18} />{label}</button>)}
        </div>
      </section>

      <section className="card">
        <h2 className="text-xl">Vandaag</h2>
        {!meals.length && <p className="text-sm text-muted">Nog geen maaltijden. Begin wanneer het uitkomt.</p>}
        {meals.map((m) => (
          <button key={m.id} className="flex w-full items-center justify-between gap-3 border-t border-line py-2 text-left" onClick={() => setDraft(m)}>
            <span className="min-w-0"><span className="block truncate">{m.name}</span><span className="text-xs text-muted">{m.time} · {m.type}{m.effect ? '' : ' · tik om je gevoel toe te voegen'}</span></span>
            <span className="shrink-0 tabular-nums">{num(sumItems(m.items).kcal)} kcal</span>
          </button>
        ))}
      </section>

      <NutritionTargetsCard />

      <CollapsibleCard id="snacks" title="Warme avond- en snacksuggesties" summary="Iets warms voor de avondtrek">
        {SNACKS.map(([name, why, parts]) => {
          const items = parts.map(([n, g]) => ({ ...FOODS.find((f) => f.name === n)!, grams: g }));
          return (
            <div key={name} className="flex items-center gap-2 border-t border-line pt-2">
              <div className="flex-1"><div>{name}</div><div className="text-xs text-muted">{why} · ± {num(sumItems(items).kcal)} kcal</div></div>
              <button className="btn-soft" onClick={() => setDraft(newMeal(name, items, 'hand'))}>Voeg toe</button>
            </div>
          );
        })}
      </CollapsibleCard>

      <CollapsibleCard id="favorieten" title="Favorieten" summary={d.favorites.length ? `${d.favorites.length} bewaard` : 'Nog geen favorieten'}>
        {!d.favorites.length && <p className="text-sm text-muted">Vink bij het bewaren van een maaltijd ‘favoriet’ aan.</p>}
        {d.favorites.map((f) => (
          <div key={f.id} className="flex items-center gap-2 border-t border-line pt-2">
            <div className="flex-1">{f.name}<div className="text-xs text-muted">{num(sumItems(f.items).kcal)} kcal</div></div>
            <button className="btn-soft" onClick={() => setDraft(newMeal(f.name, f.items, 'favoriet'))}>Voeg toe</button>
            <button className="icon-btn" aria-label={`${f.name} uit favorieten`} onClick={() => update((s) => ({ ...s, favorites: s.favorites.filter((x) => x.id !== f.id) }))}><Trash2 size={16} /></button>
          </div>
        ))}
      </CollapsibleCard>

      {open === 'foto' && <MealPhotoModal onClose={close} onResult={result} />}
      {open === 'code' && <BarcodeScannerModal onClose={close} onResult={result} />}
      {open === 'zoek' && <ProductSearchModal onClose={close} onResult={result} />}
      {open === 'recept' && <RecipeImportModal onClose={close} onResult={result} />}
      {open === 'hand' && <ManualModal onClose={close} onResult={result} />}
      {draft && <MealEditor meal={draft} onClose={() => setDraft(null)} />}
    </div>
  );
}
