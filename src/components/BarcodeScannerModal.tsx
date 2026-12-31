import { useEffect, useRef, useState } from 'react';
import type { Meal } from '../types';
import { offBarcode, type OffProduct } from '../lib/food';
import { toNumber } from '../lib/date';
import { ItemDetails, newMeal } from './MealEditor';
import { MICRO_REF } from '../lib/food';
import { Field, Modal } from './ui';

export function BarcodeScannerModal({ onClose, onResult }: { onClose: () => void; onResult: (m: Meal) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [code, setCode] = useState('');
  const [manual, setManual] = useState('');
  const [product, setProduct] = useState<OffProduct | null>(null);
  const [grams, setGrams] = useState('');
  const [status, setStatus] = useState('Richt de camera op de streepjescode.');

  useEffect(() => {
    if (code) return;
    let controls: { stop: () => void } | undefined;
    let done = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        if (done) return;
        const c = await new BrowserMultiFormatReader().decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current!, (result) => {
          if (result && !done) { done = true; c?.stop(); setCode(result.getText()); }
        });
        controls = c;
        if (done) c.stop();
      } catch { setStatus('De camera is niet beschikbaar. Typ de cijfers onder de streepjescode.'); }
    })();
    return () => { done = true; controls?.stop(); };
  }, [code]);

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    setStatus('Product zoeken…'); setProduct(null);
    offBarcode(code).then((p) => {
      if (cancelled) return;
      if (p) { setProduct(p); setGrams(String(p.portion)); setStatus(''); }
      else setStatus(`Product ${code} staat niet (volledig) in Open Food Facts.`);
    }).catch(() => !cancelled && setStatus('Open Food Facts is niet bereikbaar. Controleer je verbinding.'));
    return () => { cancelled = true; };
  }, [code]);

  const g = toNumber(grams);
  return (
    <Modal title="Streepjescode" onClose={onClose}>
      {!code && <video ref={video} className="aspect-video w-full rounded-2xl bg-muted-surface object-cover" muted playsInline />}
      {status && <p className="text-sm text-muted" role="status">{status}</p>}
      {!product && (
        <div className="flex gap-2">
          <input className="input" inputMode="numeric" aria-label="Cijfers van de streepjescode" placeholder="Cijfers" value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, ''))} />
          <button className="btn-soft" onClick={() => manual.length >= 8 && setCode(manual)}>Zoek</button>
        </div>
      )}
      {product && (
        <>
          <p><b>{product.name}</b>{product.nutriscore && ` · Nutri-Score ${product.nutriscore}`}</p>
          <Field label={`Hoeveel gram? (portie: ${product.portion} g)`}><input className="input" inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} /></Field>
          <ItemDetails item={{ ...product, grams: g || 0 }} />
          {product.microsPer100g && (
            <p className="text-xs text-muted">Per 100 g: {MICRO_REF.filter((r) => product.microsPer100g![r.key] != null).map((r) => `${r.label} ${Number(product.microsPer100g![r.key]!.toFixed(1))} ${r.unit}`).join(', ')}</p>
          )}
          <button className="btn w-full" disabled={!(g > 0)} onClick={() => onResult(newMeal(product.name, [{ ...product, grams: g }], 'barcode'))}>Verder</button>
        </>
      )}
      {code && <button className="btn-soft w-full" onClick={() => { setCode(''); setProduct(null); setStatus('Richt de camera op de streepjescode.'); }}>Opnieuw scannen</button>}
    </Modal>
  );
}
