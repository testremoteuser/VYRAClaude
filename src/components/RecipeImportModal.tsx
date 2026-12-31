import { useState } from 'react';
import { firstUrl, parseIngredient, type Recipe } from '../../shared/recipe';
import type { FoodItem, Meal } from '../types';
import { postApi } from '../lib/api';
import { matchFood } from '../lib/localFoodDb';
import { sumItems } from '../lib/calc';
import { num, toNumber } from '../lib/date';
import { newMeal } from './MealEditor';
import { Choices, Field, Modal } from './ui';

function toItems(lines: string[]) {
  const unknown: string[] = [];
  const items: FoodItem[] = [];
  for (const line of lines) {
    const { name, grams } = parseIngredient(line);
    const f = matchFood(name);
    if (f) items.push({ name: line.trim(), grams, per100: f.per100, microsPer100g: f.microsPer100g, source: `Schatting op basis van ${f.name}` });
    else {
      unknown.push(line);
      items.push({ name: line.trim(), grams, per100: { kcal: 0, protein: 0, carbs: 0, sugar: 0, fat: 0, satFat: 0, fiber: 0, salt: 0 }, source: 'Niet in de tabel: telt als 0' });
    }
  }
  return { items, unknown };
}

export function RecipeImportModal({ onClose, onResult }: { onClose: () => void; onResult: (m: Meal) => void }) {
  const [tab, setTab] = useState<'url' | 'tekst'>('url');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [text, setText] = useState('');
  const [textServings, setTextServings] = useState('1');
  const [eaters, setEaters] = useState(1);
  const [useSite, setUseSite] = useState(true);

  async function load() {
    const url = firstUrl(input);
    if (!url) return setError('Plak een link die begint met http:// of https://.');
    setBusy(true); setError(''); setRecipe(null);
    try { setRecipe(await postApi<Recipe>('/api/recipe-import', { url })); setEaters(1); }
    catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  const lines = tab === 'url' ? recipe?.ingredients ?? [] : text.split('\n').map((l) => l.trim()).filter(Boolean);
  const servings = tab === 'url' ? recipe?.servings || 1 : toNumber(textServings) || 1;
  const factor = eaters / servings;
  const { items, unknown } = toItems(lines);
  const scaled = items.map((i) => ({ ...i, grams: Math.round(i.grams * factor * 10) / 10 }));

  // Voedingswaarden van de site hebben voorrang: die gelden per portie.
  const site = tab === 'url' && recipe?.nutrition?.kcal ? recipe.nutrition : undefined;
  let finalItems = scaled;
  if (site && useSite) {
    const weight = scaled.reduce((s, i) => s + i.grams, 0) || 300 * eaters;
    const est = sumItems(scaled);
    const per = (v: number | undefined, fallback: number) => ((v != null ? v * eaters : fallback) * 100) / weight;
    finalItems = [{
      name: recipe!.title, grams: Math.round(weight), source: 'Voedingswaarden van de receptsite',
      per100: { kcal: per(site.kcal, est.kcal), protein: per(site.protein, est.protein), carbs: per(site.carbs, est.carbs), sugar: per(site.sugar, est.sugar), fat: per(site.fat, est.fat), satFat: per(site.satFat, est.satFat), fiber: per(site.fiber, est.fiber), salt: per(site.salt, est.salt) },
    }];
  }
  const total = sumItems(finalItems);

  return (
    <Modal title="Recept" onClose={onClose}>
      <Choices value={tab} onChange={(t) => { setTab(t); setEaters(1); }} options={[['url', 'Via link'], ['tekst', 'Tekst plakken']]} />
      {tab === 'url' ? (
        <>
          <Field label="Link of gedeelde tekst"><textarea className="input" rows={2} value={input} onChange={(e) => setInput(e.target.value)} /></Field>
          <button className="btn-soft" disabled={busy} onClick={() => void load()}>{busy ? 'Ophalen…' : 'Recept ophalen'}</button>
          {error && <p className="note" role="alert">{error}</p>}
        </>
      ) : (
        <>
          <Field label="Eén ingrediënt per regel"><textarea className="input" rows={6} placeholder={'200 g volkorenpasta\n1 ui\n2 el olijfolie'} value={text} onChange={(e) => setText(e.target.value)} /></Field>
          <Field label="Voor hoeveel personen is dit recept?"><input className="input" inputMode="decimal" value={textServings} onChange={(e) => setTextServings(e.target.value)} /></Field>
        </>
      )}
      {lines.length > 0 && (
        <>
          {tab === 'url' && recipe && (
            <>
              {recipe.image && <img src={recipe.image} alt="" referrerPolicy="no-referrer" className="max-h-44 w-full rounded-2xl object-cover" />}
              <p><b>{recipe.title}</b>{recipe.time && ` · ${recipe.time}`}</p>
              <p className="text-sm text-muted">Origineel recept op de site ({num(servings, 1)} personen)</p>
              {recipe.method === 'ai_web' && <p className="note">Dit recept is via webzoeken uitgelezen. Controleer het met de bron.</p>}
              {[{ title: 'Bron bekijken', url: recipe.url }, ...(recipe.sources ?? [])].map((s) => <a key={s.url} className="block truncate text-xs underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a>)}
            </>
          )}
          <Field label="Voor hoeveel personen heb je gegeten?">
            <Choices value={eaters} onChange={setEaters} options={[0.5, 1, 1.5, 2, 3, 4].map((v) => [v, num(v, 1)] as [number, string])} />
          </Field>
          <div className="flex items-center gap-3">
            <button className="btn-soft" aria-label="Minder" onClick={() => setEaters(Math.max(0.5, eaters - 0.5))}>−</button>
            <span className="tabular-nums">{num(eaters, 1)}</span>
            <button className="btn-soft" aria-label="Meer" onClick={() => setEaters(Math.min(20, eaters + 0.5))}>+</button>
          </div>
          <ul className="text-sm">{scaled.map((i, k) => <li key={k} className="flex justify-between gap-2 border-t border-line py-1"><span>{i.name}</span><span className="shrink-0 tabular-nums text-muted">± {num(i.grams)} g</span></li>)}</ul>
          {site && <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={useSite} onChange={(e) => setUseSite(e.target.checked)} />Voedingswaarden van de site gebruiken</label>}
          {!(site && useSite) && unknown.length > 0 && <p className="note">{unknown.length} ingrediënt(en) staan niet in de tabel en tellen als 0 kcal: {unknown.join(', ')}.</p>}
          <p className="text-sm tabular-nums"><b>{num(total.kcal)} kcal</b> · E {num(total.protein)} · KH {num(total.carbs)} · V {num(total.fat)} g (schatting)</p>
          <button className="btn w-full" onClick={() => onResult(newMeal(tab === 'url' ? recipe!.title : 'Eigen recept', finalItems, 'recept'))}>Verder</button>
        </>
      )}
    </Modal>
  );
}
