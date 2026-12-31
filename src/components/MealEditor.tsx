import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { FoodItem, Meal, MealType } from '../types';
import { sumItems } from '../lib/calc';
import { num, nowTime, toNumber, today, uid } from '../lib/date';
import { update } from '../lib/storage';
import { Choices, Field, Modal, toast } from './ui';

export const defaultType = (): MealType => { const h = new Date().getHours(); return h < 11 ? 'ontbijt' : h < 15 ? 'lunch' : h >= 17 && h < 21 ? 'diner' : 'snack'; };
export const newMeal = (name: string, items: FoodItem[], method: Meal['method']): Meal =>
  ({ id: uid(), date: today(), time: nowTime(), type: defaultType(), name, items, method });

export function ItemDetails({ item }: { item: FoodItem }) {
  const m = item.per100;
  const t = sumItems([item]);
  const rows: [string, keyof typeof m, string][] = [['Energie', 'kcal', 'kcal'], ['Eiwit', 'protein', 'g'], ['Koolhydraten', 'carbs', 'g'], ['waarvan suikers', 'sugar', 'g'], ['Vet', 'fat', 'g'], ['waarvan verzadigd', 'satFat', 'g'], ['Vezels', 'fiber', 'g'], ['Zout', 'salt', 'g']];
  return (
    <details className="text-xs text-muted">
      <summary className="cursor-pointer py-2">Voedingswaarden{item.brand ? ` · ${item.brand}` : ''}</summary>
      <table className="w-full tabular-nums">
        <thead><tr><th className="text-left">Per</th><th className="text-right">100 g</th><th className="text-right">{num(item.grams)} g</th></tr></thead>
        <tbody>{rows.map(([l, k, u]) => <tr key={k}><td>{l}</td><td className="text-right">{num(m[k], 1)} {u}</td><td className="text-right">{num(t[k], 1)} {u}</td></tr>)}</tbody>
      </table>
      {item.source && <p className="mt-1">Bron: {item.source}</p>}
    </details>
  );
}

export function ItemList({ items, onChange }: { items: FoodItem[]; onChange: (i: FoodItem[]) => void }) {
  return (
    <>
      {items.map((it, i) => (
        <div key={i} className="border-t border-line pt-2">
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1">{it.name}</span>
            <input className="input !w-20 text-right" inputMode="decimal" aria-label={`Gram ${it.name}`} value={it.grams || ''} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, grams: Math.max(0, toNumber(e.target.value) || 0) } : x)))} />
            <span className="text-xs text-muted">g</span>
            <span className="w-16 text-right text-sm tabular-nums">{num(sumItems([it]).kcal)} kcal</span>
            <button className="icon-btn" aria-label={`${it.name} verwijderen`} onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 size={15} /></button>
          </div>
          <ItemDetails item={it} />
        </div>
      ))}
    </>
  );
}

export function MealEditor({ meal, onClose }: { meal: Meal; onClose: () => void }) {
  const [m, setM] = useState(meal);
  const [fav, setFav] = useState(false);
  const total = sumItems(m.items);
  function save() {
    if (!m.items.length) return toast('Voeg minstens één ingrediënt toe.');
    const clean = { ...m, name: m.name.trim() || m.items[0].name };
    update((s) => ({
      ...s,
      meals: s.meals.some((x) => x.id === m.id) ? s.meals.map((x) => (x.id === m.id ? clean : x)) : [...s.meals, clean],
      favorites: fav ? [...s.favorites.filter((f) => f.name !== clean.name), { id: uid(), name: clean.name, type: clean.type, items: clean.items }] : s.favorites,
    }));
    toast('Maaltijd bewaard.');
    onClose();
  }
  return (
    <Modal title="Maaltijd" onClose={onClose}>
      <Field label="Naam"><input className="input" value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} /></Field>
      <Choices<MealType> value={m.type} onChange={(type) => setM({ ...m, type })} options={[['ontbijt', 'Ontbijt'], ['lunch', 'Lunch'], ['diner', 'Diner'], ['snack', 'Snack']]} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Datum"><input className="input" type="date" max={today()} value={m.date} onChange={(e) => e.target.value && setM({ ...m, date: e.target.value })} /></Field>
        <Field label="Tijd"><input className="input" type="time" value={m.time} onChange={(e) => setM({ ...m, time: e.target.value })} /></Field>
      </div>
      <ItemList items={m.items} onChange={(items) => setM({ ...m, items })} />
      <p className="text-sm tabular-nums">Totaal: <b>{num(total.kcal)} kcal</b> · E {num(total.protein)} · KH {num(total.carbs)} · V {num(total.fat)} g</p>
      <details className="text-sm">
        <summary className="min-h-10 cursor-pointer py-2 text-muted">Hoe voelde je je na deze maaltijd?</summary>
        <div className="space-y-2">
          <Field label="Energie"><Choices value={m.effect?.energy} onChange={(energy) => setM({ ...m, effect: { ...m.effect, energy } })} options={['dip', 'rustig', 'goed']} /></Field>
          <Field label="Mentaal"><Choices value={m.effect?.mind} onChange={(mind) => setM({ ...m, effect: { ...m.effect, mind } })} options={['onrustig', 'neutraal', 'fijn']} /></Field>
          <Field label="Trek later"><Choices value={m.effect?.craving} onChange={(craving) => setM({ ...m, effect: { ...m.effect, craving } })} options={['meer', 'gelijk', 'minder']} /></Field>
        </div>
      </details>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={fav} onChange={(e) => setFav(e.target.checked)} />Ook bewaren als favoriet</label>
      <button className="btn w-full" onClick={save}>Bewaren</button>
    </Modal>
  );
}
