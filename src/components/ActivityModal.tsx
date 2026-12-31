import { useState } from 'react';
import type { Activity } from '../types';
import { activityKcal, EXERCISES, latestWeight } from '../lib/calc';
import { nowTime, toNumber, today, uid } from '../lib/date';
import { getData, update } from '../lib/storage';
import { Choices, Field, Modal, toast } from './ui';

export function ActivityModal({ edit, onClose }: { edit?: Activity; onClose: () => void }) {
  const [kind, setKind] = useState(edit?.kind ?? 'Wandelen');
  const [intensity, setIntensity] = useState<Activity['intensity']>(edit?.intensity ?? 'matig');
  const [f, setF] = useState({ minutes: String(edit?.minutes ?? 30), distance: String(edit?.distanceKm ?? ''), hr: String(edit?.heartRate ?? ''), time: edit?.time ?? nowTime(), note: edit?.note ?? '' });
  const cadence = EXERCISES.find((e) => e.kind === kind)?.cadence ?? 0;
  const [counted, setCounted] = useState(edit?.stepsAlreadyCounted ?? true);
  const data = getData();
  const minutes = toNumber(f.minutes);
  const hr = toNumber(f.hr) || undefined;
  const kcal = minutes > 0 ? activityKcal(data.profile!, latestWeight(data), kind, intensity, minutes, hr) : 0;

  function save() {
    if (!(minutes > 0 && minutes <= 1440)) return toast('Vul een duur in minuten in.');
    const a: Activity = {
      id: edit?.id ?? uid(), date: edit?.date ?? today(), time: f.time, kind, intensity, minutes, kcal,
      distanceKm: toNumber(f.distance) || undefined, heartRate: hr, note: f.note.trim() || undefined,
      stepsAlreadyCounted: cadence > 0 && counted,
    };
    update((s) => ({ ...s, activities: edit ? s.activities.map((x) => (x.id === a.id ? a : x)) : [...s.activities, a] }));
    toast('Activiteit bewaard.');
    onClose();
  }
  const input = (key: keyof typeof f, label: string, type = 'text') => (
    <Field label={label}><input className="input" type={type} inputMode={type === 'text' && key !== 'note' ? 'decimal' : undefined} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></Field>
  );

  return (
    <Modal title={edit ? 'Activiteit bewerken' : 'Activiteit'} onClose={onClose}>
      <Field label="Soort"><select className="input" value={kind} onChange={(e) => setKind(e.target.value)}>{EXERCISES.map((e) => <option key={e.kind}>{e.kind}</option>)}</select></Field>
      <Field label="Intensiteit"><Choices value={intensity} onChange={setIntensity} options={[['licht', 'Licht'], ['matig', 'Matig'], ['intensief', 'Intensief']]} /></Field>
      <div className="grid grid-cols-2 gap-3">
        {input('minutes', 'Duur (minuten)')}{input('time', 'Begintijd', 'time')}
        {input('distance', 'Afstand (km, optioneel)')}{input('hr', 'Gem. hartslag (optioneel)')}
      </div>
      {input('note', 'Notitie (optioneel)')}
      {cadence > 0 && (
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={counted} onChange={(e) => setCounted(e.target.checked)} />Deze stappen staan al in mijn stappenteller</label>
      )}
      <p className="text-sm text-muted">Ongeveer <b className="tabular-nums">{kcal}</b> kcal boven je rustverbruik.</p>
      <button className="btn w-full" onClick={save}>Bewaren</button>
    </Modal>
  );
}
