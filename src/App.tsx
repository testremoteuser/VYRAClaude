import { useEffect, useState } from 'react';
import { ChartLine, House, Settings, Target, Utensils } from 'lucide-react';
import { setStorageErrorHandler, useData, patchDay } from './lib/storage';
import { today } from './lib/date';
import { startReminderLoop } from './lib/notify';
import { useStepCounter } from './hooks/useStepCounter';
import { toast, ToastHost } from './components/ui';
import { Onboarding } from './components/Onboarding';
import { TodayView } from './views/TodayView';
import { FoodView } from './views/FoodView';
import { OverviewView } from './views/OverviewView';
import { CelebrationWatcher, GoalsView } from './views/GoalsView';
import { SettingsView } from './views/SettingsView';

const TABS = [['vandaag', 'Vandaag', House], ['voeding', 'Voeding', Utensils], ['voortgang', 'Voortgang', ChartLine], ['doelen', 'Doelen', Target], ['instellingen', 'Instellingen', Settings]] as const;
type Tab = (typeof TABS)[number][0];

export default function App() {
  const d = useData();
  const [tab, setTab] = useState<Tab>('vandaag');
  const [addMeal, setAddMeal] = useState(false);
  const [, setDay] = useState(today());
  const steps = useStepCounter(() => patchDay(today(), (x) => ({ steps: (x.steps ?? 0) + 1 })));

  useEffect(() => {
    setStorageErrorHandler(() => toast('Opslaan lukt niet: de opslag is vol of geblokkeerd. Maak een back-up.'));
    // Na middernacht moet ‘vandaag’ vanzelf verspringen.
    const t = window.setInterval(() => setDay(today()), 60000);
    const stop = startReminderLoop();
    return () => { clearInterval(t); stop(); };
  }, []);

  const go = (t: Tab) => { setTab(t); window.scrollTo(0, 0); };
  if (!d.profile) return <><Onboarding /><ToastHost /></>;

  return (
    <>
      <nav className="nav" aria-label="Hoofdmenu">
        <span className="hidden font-display text-2xl tracking-widest md:block">VYRA</span>
        <div className="flex w-full justify-around md:w-auto md:gap-1">
          {TABS.map(([key, label, Icon]) => (
            <button key={key} className="tab" aria-current={tab === key ? 'page' : undefined} onClick={() => go(key)}><Icon size={20} /><span>{label}</span></button>
          ))}
        </div>
      </nav>
      <main className="page">
        {tab === 'vandaag' && <TodayView steps={steps} onAddMeal={() => { setAddMeal(true); go('voeding'); }} />}
        {tab === 'voeding' && <FoodView initial={addMeal} onConsumed={() => setAddMeal(false)} />}
        {tab === 'voortgang' && <OverviewView onHealth={() => { try { sessionStorage.setItem('vyra-open-health-sync', '1'); } catch { /* negeren */ } go('instellingen'); }} />}
        {tab === 'doelen' && <GoalsView />}
        {tab === 'instellingen' && <SettingsView />}
      </main>
      <CelebrationWatcher />
      <ToastHost />
    </>
  );
}
