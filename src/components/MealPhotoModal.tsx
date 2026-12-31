import { useState } from 'react';
import type { FoodItem, Macros } from '../types';
import { postApi } from '../lib/api';
import { FOODS, matchFood } from '../lib/localFoodDb';
import { ItemList, newMeal } from './MealEditor';
import { Modal } from './ui';
import type { Meal } from '../types';

interface Analysis {
  dish: string; confidence: 'hoog' | 'gemiddeld' | 'laag'; hiddenOilNote?: string;
  items: (Macros & { name: string; grams: number })[]; sources: { title: string; url: string }[];
}

async function compress(file: File) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}

const FOOD101: Record<string, string> = {
  pizza: 'Pizza margherita', lasagna: 'Lasagne', spaghetti_bolognese: 'Spaghetti bolognese', french_fries: 'Frites uit oven',
  omelette: 'Omelet', grilled_salmon: 'Zalm bereid', steak: 'Biefstuk bereid', fried_rice: 'Nasi', hummus: 'Hummus',
};

export function MealPhotoModal({ onClose, onResult }: { onClose: () => void; onResult: (m: Meal) => void }) {
  const [image, setImage] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [res, setRes] = useState<Analysis | null>(null);
  const [items, setItems] = useState<FoodItem[]>([]);

  async function online(data: string) {
    setError(''); setBusy('Je foto wordt herkend… dit kan even duren.');
    try {
      const r = await postApi<Analysis>('/api/meal/analyze', { image: data });
      setRes(r);
      setItems(r.items.map((i) => {
        const g = i.grams || 100, f = 100 / g;
        return { name: i.name, grams: g, source: 'Online fotoherkenning (schatting)', per100: { kcal: i.kcal * f, protein: i.protein * f, carbs: i.carbs * f, sugar: i.sugar * f, fat: i.fat * f, satFat: i.satFat * f, fiber: i.fiber * f, salt: i.salt * f } };
      }));
    } catch (e) { setError((e as Error).message); }
    setBusy('');
  }

  async function offline() {
    setError(''); setBusy('Offline model laden… de eerste keer is internet nodig.');
    try {
      const { pipeline } = await import('@huggingface/transformers');
      const classify = await pipeline('image-classification', 'onnx-community/swin-finetuned-food101-ONNX', { dtype: 'q8' });
      const out = (await classify(image, { top_k: 3 })) as { label: string; score: number }[];
      const label = out[0].label;
      const nice = label.replace(/_/g, ' ');
      const food = FOODS.find((f) => f.name === FOOD101[label]) ?? matchFood(nice);
      const fallback: FoodItem = { name: nice, grams: 300, per100: { kcal: 160, protein: 7, carbs: 18, sugar: 4, fat: 6, satFat: 2, fiber: 1.5, salt: 0.8 }, source: 'Offline schatting (algemeen gerecht)' };
      setItems([food ? { ...food, source: 'Offline schatting' } : fallback]);
      setRes({ dish: food?.name ?? nice, confidence: 'laag', items: [], sources: [] });
    } catch {
      setError('Offline schatten lukte niet. Het model moet één keer online gedownload zijn. Je kunt de maaltijd ook via zoeken of handmatig toevoegen.');
    }
    setBusy('');
  }

  async function pick(file?: File) {
    if (!file) return;
    setRes(null); setError('');
    try {
      const data = await compress(file);
      setImage(data);
      if (navigator.onLine) await online(data);
    } catch { setError('Deze afbeelding kon niet gelezen worden.'); }
  }

  return (
    <Modal title="Foto herkennen" onClose={onClose}>
      <p className="text-xs text-muted">Je foto wordt voor online herkenning naar een externe dienst gestuurd. Offline schatten blijft op je toestel.</p>
      <div className="flex flex-wrap gap-2">
        <label className="btn cursor-pointer">Foto maken<input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} /></label>
        <label className="btn-soft cursor-pointer">Kies uit galerij<input type="file" accept="image/*" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} /></label>
      </div>
      {image && <img src={image} alt="Jouw maaltijd" className="max-h-52 w-full rounded-2xl object-cover" />}
      {busy && <p className="note" role="status">{busy}</p>}
      {error && <p className="note" role="alert">{error}</p>}
      {image && !busy && (
        <div className="flex gap-2">
          <button className="btn-soft" onClick={() => void offline()}>Offline schatten</button>
          <button className="btn-soft" onClick={() => void online(image)}>Opnieuw online</button>
        </div>
      )}
      {res && (
        <>
          <p className="text-sm"><b>{res.dish}</b> · betrouwbaarheid {res.confidence}. Controleer de grammen.</p>
          {res.hiddenOilNote && <p className="note">{res.hiddenOilNote}</p>}
          <ItemList items={items} onChange={setItems} />
          {res.sources.length > 0 && (
            <div className="text-xs text-muted">Bronnen:{res.sources.map((s) => <a key={s.url} className="block truncate underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a>)}</div>
          )}
          <button className="btn w-full" disabled={!items.length} onClick={() => onResult(newMeal(res.dish, items, 'foto'))}>Verder</button>
        </>
      )}
    </Modal>
  );
}
