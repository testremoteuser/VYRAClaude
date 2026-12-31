import { useState } from 'react';
import type { FoodItem, Meal } from '../types';
import { offSearch } from '../lib/food';
import { searchLocal } from '../lib/localFoodDb';
import { num, toNumber } from '../lib/date';
import { ItemDetails, ItemList, newMeal } from './MealEditor';
import { Field, Modal } from './ui';

export function ProductSearchModal({ onClose, onResult }: { onClose: () => void; onResult: (m: Meal) => void }) {
  const [q, setQ] = useState('');
  const [online, setOnline] = useState<FoodItem[]>([]);
  const [status, setStatus] = useState('');
  const [picked, setPicked] = useState<FoodItem[]>([]);
  const results = [...searchLocal(q), ...online];

  async function search() {
    if (q.trim().length < 2) return;
    setStatus('Zoeken in Open Food Facts…'); setOnline([]);
    try { const r = await offSearch(q.trim()); setOnline(r); setStatus(r.length ? '' : 'Niets gevonden online.'); }
    catch { setStatus('Online zoeken lukt nu niet. De lokale tabel werkt wel.'); }
  }

  return (
    <Modal title="Product zoeken" onClose={onClose}>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void search(); }}>
        <input className="input" autoFocus aria-label="Zoekterm" placeholder="bijv. magere kwark" value={q} onChange={(e) => { setQ(e.target.value); setOnline([]); setStatus(''); }} />
        <button className="btn-soft">Online</button>
      </form>
      {status && <p className="text-sm text-muted" role="status">{status}</p>}
      {picked.length > 0 && (
        <div className="note">
          <b>Gekozen</b>
          <ItemList items={picked} onChange={setPicked} />
          <button className="btn mt-2 w-full" onClick={() => onResult(newMeal(picked.map((p) => p.name).join(', ').slice(0, 60), picked, 'zoeken'))}>Verder</button>
        </div>
      )}
      {results.map((f, i) => (
        <div key={`${f.name}-${i}`} className="border-t border-line pt-2">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1"><div>{f.name}</div><div className="text-xs text-muted">{f.brand ? `${f.brand} · ` : ''}{num(f.per100.kcal)} kcal/100 g · portie {num(f.grams)} g</div></div>
            <button className="btn-soft" onClick={() => setPicked([...picked, { ...f }])}>Kies</button>
          </div>
          <ItemDetails item={f} />
        </div>
      ))}
    </Modal>
  );
}

export function ManualModal({ onClose, onResult }: { onClose: () => void; onResult: (m: Meal) => void }) {
  const [f, setF] = useState({ name: '', grams: '100', kcal: '', protein: '', carbs: '', sugar: '', fat: '', satFat: '', fiber: '', salt: '' });
  const labels: Record<keyof typeof f, string> = { name: 'Naam', grams: 'Gegeten (g)', kcal: 'kcal', protein: 'Eiwit (g)', carbs: 'Koolhydraten (g)', sugar: 'Suikers (g)', fat: 'Vet (g)', satFat: 'Verzadigd (g)', fiber: 'Vezels (g)', salt: 'Zout (g)' };
  const n = (s: string) => Math.max(0, toNumber(s) || 0);
  const valid = f.name.trim() && n(f.grams) > 0 && f.kcal.trim() !== '';
  return (
    <Modal title="Handmatig" onClose={onClose}>
      <p className="text-sm text-muted">Vul de waarden in voor de hele portie die je at.</p>
      <div className="grid grid-cols-2 gap-3">
        {(Object.keys(f) as (keyof typeof f)[]).map((k) => (
          <div key={k} className={k === 'name' ? 'col-span-2' : ''}><Field label={labels[k]}><input className="input" inputMode={k === 'name' ? 'text' : 'decimal'} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field></div>
        ))}
      </div>
      <button className="btn w-full" disabled={!valid} onClick={() => {
        const g = n(f.grams), x = (s: string) => (n(s) * 100) / g;
        onResult(newMeal(f.name.trim(), [{ name: f.name.trim(), grams: g, source: 'Zelf ingevoerd', per100: { kcal: x(f.kcal), protein: x(f.protein), carbs: x(f.carbs), sugar: x(f.sugar), fat: x(f.fat), satFat: x(f.satFat), fiber: x(f.fiber), salt: x(f.salt) } }], 'hand'));
      }}>Verder</button>
    </Modal>
  );
}
