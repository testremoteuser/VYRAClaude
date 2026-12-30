import type { NotifSettings } from '../types';
import { getData } from './storage';
import { today } from './date';

export const REMINDERS: { key: keyof NotifSettings; label: string; times: string[]; text: string; days?: string }[] = [
  { key: 'water', label: 'Water', times: ['10:30', '15:00'], text: 'Tijd voor een glas water of kop thee.' },
  { key: 'meals', label: 'Maaltijden', times: ['12:30', '18:00'], text: 'Een rustig eetmoment. Loggen mag, hoeft niet.' },
  { key: 'movement', label: 'Bewegen', times: ['14:00'], text: 'Zin in een klein rondje?' },
  { key: 'sleep', label: 'Slaap', times: ['22:00'], text: 'Rustig afbouwen richting bed.' },
  { key: 'reflection', label: 'Weekreflectie', times: ['19:00'], text: 'Even terugkijken op je week.', days: 'SU' },
];

export async function showNotification(body: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification('VYRA', { body, icon: '/icon-192.png', tag: body });
    else new Notification('VYRA', { body });
    return true;
  } catch { return false; }
}

/** Werkt alleen zolang de app openstaat of kort op de achtergrond draait. */
export function startReminderLoop() {
  const sent = new Set<string>();
  const t = window.setInterval(() => {
    const now = new Date();
    const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    for (const r of REMINDERS) {
      const id = `${today()}-${r.key}-${hm}`;
      if (getData().notif[r.key] && r.times.includes(hm) && (!r.days || now.getDay() === 0) && !sent.has(id)) { sent.add(id); void showNotification(r.text); }
    }
  }, 30000);
  return () => clearInterval(t);
}

export function buildIcs(settings: NotifSettings) {
  const day = today().replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const events = REMINDERS.filter((r) => settings[r.key]).flatMap((r) => r.times.map((time) => [
    'BEGIN:VEVENT', `UID:vyra-${r.key}-${time.replace(':', '')}@vyra`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${time.replace(':', '')}00`,
    'DURATION:PT10M', `RRULE:${r.days ? `FREQ=WEEKLY;BYDAY=${r.days}` : 'FREQ=DAILY'}`, `SUMMARY:VYRA: ${r.label}`, `DESCRIPTION:${r.text.replace(/,/g, '\\,')}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:VYRA', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT',
  ].join('\r\n')));
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VYRA//NL', ...events, 'END:VCALENDAR', ''].join('\r\n');
}

export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
