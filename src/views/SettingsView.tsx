import { useEffect, useState } from 'react';
import { emptyData, parseData, update, useData, wipe } from '../lib/storage';
import { importHealth, type HealthImport } from '../lib/health';
import { addDays, lastDays, num, today, toNumber, uid } from '../lib/date';
import { buildIcs, download, REMINDERS, showNotification } from '../lib/notify';
import { Choices, CollapsibleCard, Field, Modal, toast } from '../components/ui';
import { ProfileForm } from '../components/Onboarding';

export function SettingsView() {
  const d = useData();
  const p = d.profile!;
  const [edit, setEdit] = useState(false);
  return (
    <div className="space-y-3">
      <h1 className="text-3xl">Instellingen</h1>
      <section className="card flex items-center justify-between gap-3">
        <div><b>{p.name}</b><p className="text-sm text-muted">{p.age} jaar · {p.heightCm} cm · streef {num(p.targetWeight, 1)} kg</p></div>
        <button className="btn-soft" onClick={() => setEdit(true)}>Gegevens wijzigen</button>
      </section>
      <GoalsCard />
      <HealthSyncCard />
      <NotificationCard />
      <AppCard />
      {edit && <Modal title="Gegevens wijzigen" onClose={() => setEdit(false)}><ProfileForm onDone={() => { setEdit(false); toast('Opgeslagen.'); }} /></Modal>}
    </div>
  );
}

function GoalsCard() {
  const d = useData();
  const p = d.profile!;
  const [own, setOwn] = useState('');
  const [water, setWater] = useState(String(p.waterGoal));
  const week = lastDays(7).map((x) => d.days[x]?.steps).filter((v): v is number => v != null);
  const set = (patch: Partial<typeof p>) => { update((s) => ({ ...s, profile: { ...s.profile!, ...patch } })); toast('Opgeslagen.'); };
  return (
    <CollapsibleCard id="dagdoelen" title="Dagelijkse doelen" summary={`${num(p.stepGoal)} stappen · ${num(p.waterGoal)} ml`}>
      <Field label="Stappendoel"><Choices value={p.stepGoal} onChange={(v) => set({ stepGoal: v })} options={[3000, 5000, 7500, 10000, 12000].map((v) => [v, num(v)] as [number, string])} /></Field>
      <div className="flex gap-2">
        <input className="input" inputMode="numeric" placeholder="Eigen aantal" aria-label="Eigen stappendoel" value={own} onChange={(e) => setOwn(e.target.value)} />
        <button className="btn-soft" onClick={() => { const n = toNumber(own); if (n >= 500 && n <= 40000) { set({ stepGoal: Math.round(n) }); setOwn(''); } else toast('Kies 500 tot 40.000.'); }}>Zet</button>
      </div>
      <p className="text-sm text-muted">7-daags gemiddelde: {week.length ? num(week.reduce((a, b) => a + b, 0) / week.length) : '–'} stappen</p>
      <Field label="Waterdoel (ml)">
        <span className="flex gap-2"><input className="input" inputMode="numeric" value={water} onChange={(e) => setWater(e.target.value)} />
          <button type="button" className="btn-soft" onClick={() => { const n = toNumber(water); if (n >= 1000 && n <= 4000) set({ waterGoal: Math.round(n) }); else toast('Kies 1000 tot 4000 ml.'); }}>Zet</button></span>
      </Field>
    </CollapsibleCard>
  );
}

function HealthSyncCard() {
  const [preview, setPreview] = useState<HealthImport | null>(null);
  const [range, setRange] = useState<30 | 90 | 0>(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [google, setGoogle] = useState(false);
  useEffect(() => {
    fetch('/api/google/status').then((r) => (r.headers.get('content-type')?.includes('json') ? r.json() : null)).then((j) => setGoogle(!!j?.configured)).catch(() => {});
  }, []);
  const from = range ? addDays(today(), -range + 1) : '';
  const days = Object.entries(preview?.days ?? {}).filter(([d]) => d >= from && d <= today());
  const workouts = (preview?.workouts ?? []).filter((w) => w.date >= from && w.date <= today());

  async function pick(file?: File) {
    if (!file) return;
    setBusy(true); setError(''); setPreview(null);
    try { setPreview(await importHealth(file)); } catch (e) { setError(e instanceof Error ? e.message : 'Het bestand kon niet gelezen worden.'); }
    setBusy(false);
  }
  function apply() {
    update((s) => {
      const next = { ...s.days };
      for (const [date, v] of days) {
        const cur = next[date] ?? {};
        next[date] = { ...cur, ...(v.steps != null && { steps: Math.max(cur.steps ?? 0, v.steps) }), ...(v.sleepHours != null && { sleepHours: Math.round(v.sleepHours * 4) / 4 }), ...(v.heartRate != null && { heartRate: v.heartRate }) };
      }
      const known = new Set(s.activities.map((a) => a.note));
      // Geïmporteerde trainingen: stappen zitten al in het dagtotaal.
      const added = workouts.filter((w) => !known.has(`import ${w.key}`)).map((w) => ({ id: uid(), date: w.date, time: w.time, kind: w.kind, intensity: 'matig' as const, minutes: w.minutes, kcal: w.kcal, note: `import ${w.key}`, stepsAlreadyCounted: true, imported: true }));
      return { ...s, days: next, activities: [...s.activities, ...added] };
    });
    toast(`${days.length} dagen en ${workouts.length} trainingen geïmporteerd.`);
    setPreview(null);
  }

  return (
    <CollapsibleCard id="health-sync" title="Gezondheidsdata koppelen & importeren" summary="Samsung Health of Google Fit">
      <p className="text-sm">Kies een export (.zip, .csv of .json). Alles wordt op dit toestel uitgelezen. Samsung Health: Instellingen → Persoonlijke gegevens downloaden. Google Fit: takeout.google.com.</p>
      <label className="btn-soft cursor-pointer">{busy ? 'Lezen…' : 'Bestand kiezen'}<input type="file" accept=".zip,.csv,.json" className="sr-only" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
      {error && <p className="note" role="alert">{error}</p>}
      {preview && (
        <div className="space-y-2">
          <Choices value={range} onChange={setRange} options={[[30, '30 dagen'], [90, '90 dagen'], [0, 'Alles']]} />
          <p className="text-sm">{days.length} dagen ({days.filter(([, v]) => v.steps).length} met stappen, {days.filter(([, v]) => v.sleepHours).length} met slaap, {days.filter(([, v]) => v.heartRate).length} met hartslag), {workouts.length} trainingen.</p>
          <ul className="text-xs tabular-nums text-muted">{days.sort().slice(-5).map(([d, v]) => <li key={d}>{d}: {v.steps ?? '–'} stappen, {v.sleepHours ? num(v.sleepHours, 1) : '–'} u slaap{v.kcal ? `, ${v.kcal} kcal totaal volgens bron` : ''}</li>)}</ul>
          <button className="btn" disabled={!days.length && !workouts.length} onClick={apply}>Importeren</button>
        </div>
      )}
      <div className="border-t border-line pt-2 text-sm">
        <b>Directe Google Health-koppeling</b>
        {google ? <button className="btn-soft mt-2" onClick={() => window.open('/api/google/start', 'vyra-google', 'width=480,height=640')}>Koppelen (test)</button>
          : <p className="text-muted">Voorbereid, maar niet ingesteld op deze server. Gebruik de import hierboven.</p>}
      </div>
    </CollapsibleCard>
  );
}

function NotificationCard() {
  const d = useData();
  const active = REMINDERS.filter((r) => d.notif[r.key]);
  async function toggle(key: keyof typeof d.notif) {
    if (!d.notif[key] && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
    update((s) => ({ ...s, notif: { ...s.notif, [key]: !s.notif[key] } }));
  }
  return (
    <CollapsibleCard id="meldingen" title="Meldingen & herinneringen" summary={active.length ? active.map((r) => r.label).join(', ') : 'Uit'}>
      {REMINDERS.map((r) => (
        <label key={r.key} className="flex min-h-11 items-center justify-between gap-2 text-sm"><span>{r.label} <span className="text-muted">({r.times.join(', ')}{r.days ? ', zondag' : ''})</span></span><input type="checkbox" checked={d.notif[r.key]} onChange={() => void toggle(r.key)} /></label>
      ))}
      <p className="text-xs text-muted">Browsermeldingen komen alleen zolang VYRA draait. Voor betrouwbare herinneringen zet je ze in je agenda.</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-soft" onClick={async () => toast((await showNotification('Dit is een testmelding.')) ? 'Testmelding verstuurd.' : 'Meldingen zijn niet toegestaan of niet ondersteund. Controleer je browserinstellingen.')}>Testmelding</button>
        <button className="btn-soft" disabled={!active.length} onClick={() => download('vyra-herinneringen.ics', buildIcs(d.notif), 'text/calendar')}>Agenda (.ics)</button>
      </div>
    </CollapsibleCard>
  );
}

interface InstallEvent extends Event { prompt: () => Promise<void> }
let installEvent: InstallEvent | null = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e as InstallEvent; });

function AppCard() {
  const d = useData();
  const [confirm, setConfirm] = useState(false);
  const [restore, setRestore] = useState<ReturnType<typeof parseData>>(null);
  return (
    <CollapsibleCard id="app" title="App op je telefoon & back-up" summary="Installeren, back-up en wissen">
      <button className="btn-soft" onClick={async () => { if (installEvent) { await installEvent.prompt(); installEvent = null; } else toast('Kies in je browsermenu ‘Toevoegen aan startscherm’.'); }}>App installeren</button>
      <p className="text-xs text-muted">Je gegevens staan alleen op dit apparaat. Maak af en toe een back-up; browsergegevens wissen verwijdert ook VYRA.</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-soft" onClick={() => download(`vyra-backup-${today()}.json`, JSON.stringify(d), 'application/json')}>Back-up downloaden</button>
        <label className="btn-soft cursor-pointer">Herstellen<input type="file" accept=".json" className="sr-only" onChange={async (e) => {
          const file = e.target.files?.[0]; e.target.value = '';
          if (!file) return;
          try { const data = parseData(JSON.parse(await file.text())); if (data) setRestore(data); else toast('Dit is geen geldige VYRA-back-up.'); }
          catch { toast('Dit bestand kon niet gelezen worden.'); }
        }} /></label>
        <button className="btn-soft" onClick={() => setConfirm(true)}>Alles wissen</button>
      </div>
      {restore && (
        <Modal title="Back-up herstellen?" onClose={() => setRestore(null)}>
          <p>Je huidige gegevens worden vervangen ({restore.meals.length} maaltijden in de back-up).</p>
          <button className="btn w-full" onClick={() => { update(() => ({ ...emptyData(), ...restore })); setRestore(null); toast('Back-up hersteld.'); }}>Herstellen</button>
        </Modal>
      )}
      {confirm && (
        <Modal title="Alles wissen?" onClose={() => setConfirm(false)}>
          <p>Al je VYRA-gegevens op dit apparaat worden verwijderd. Dit kan niet ongedaan worden gemaakt.</p>
          <button className="btn w-full" onClick={wipe}>Ja, alles wissen</button>
          <button className="btn-soft w-full" onClick={() => setConfirm(false)}>Nee, bewaren</button>
        </Modal>
      )}
    </CollapsibleCard>
  );
}
