import type { AppData } from '../types';
import { cyclePhase, dayPlan, eaten, latestWeight, mealsOn, periodStats } from './calc';
import { lastDays, nl, num, today } from './date';
import { MICRO_REF, microTotals } from './food';

export async function exportPdf(d: AppData, days: number, periodLabel: string) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const p = d.profile!;
  let y = 24;
  const space = (h: number) => { if (y + h > 280) { doc.addPage(); y = 20; } };
  const heading = (t: string) => { space(20); y += 6; doc.setFont('times', 'bold').setFontSize(15).setTextColor(74, 99, 86).text(t, 18, y); doc.setDrawColor(234, 224, 214).line(18, y + 2, 192, y + 2); y += 9; };
  const line = (t: string) => {
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(43, 42, 38);
    for (const part of doc.splitTextToSize(t, 174) as string[]) { space(6); doc.text(part, 18, y); y += 5.5; }
  };
  const f = (v: number | null, unit: string, digits = 0) => (v == null ? 'geen gegevens' : `${num(v, digits)} ${unit}`);

  doc.setFont('times', 'bold').setFontSize(28).setTextColor(74, 99, 86).text('VYRA', 18, y);
  doc.setFont('times', 'italic').setFontSize(12).setTextColor(107, 101, 94).text('Your body. Your journey.', 18, y + 7);
  y += 12;
  line(`Voortgangsrapport (${periodLabel}), gemaakt op ${nl(today(), { day: 'numeric', month: 'long', year: 'numeric' })}`);
  heading('Profiel');
  line(`${p.name}, ${p.age} jaar, ${p.heightCm} cm. Start ${num(p.startWeight, 1)} kg, nu ${num(latestWeight(d), 1)} kg, streef ${num(p.targetWeight, 1)} kg.`);
  const s = periodStats(d, lastDays(days));
  heading('Samenvatting van de periode');
  line(`Gemiddeld gegeten: ${f(s.eaten, 'kcal')}`);
  line(`Geschat vetverschil: ${s.fatKg == null ? 'geen gegevens' : `${num(s.fatKg, 1)} kg (positief = tekort, ${s.completeDays} dagen)`}`);
  line(`Stappen: ${f(s.steps, '')}   Water: ${f(s.water, 'ml')}`);
  line(`Slaap: ${f(s.sleep, 'uur', 1)}   Energie: ${f(s.energy, '/ 5', 1)}`);

  heading('Gewichtslijn');
  const w = [...d.weights].sort((a, b) => a.date.localeCompare(b.date)).slice(-40);
  if (w.length > 1) {
    space(55);
    const all = [...w.map((x) => x.kg), p.targetWeight];
    const min = Math.min(...all) - 1, max = Math.max(...all) + 1;
    const X = (i: number) => 18 + (i / (w.length - 1)) * 174, Y = (kg: number) => y + 45 - ((kg - min) / (max - min)) * 45;
    doc.setDrawColor(212, 156, 149).setLineDashPattern([2, 2], 0).line(18, Y(p.targetWeight), 192, Y(p.targetWeight)).setLineDashPattern([], 0);
    doc.setDrawColor(74, 99, 86).setLineWidth(0.6);
    for (let i = 1; i < w.length; i++) doc.line(X(i - 1), Y(w[i - 1].kg), X(i), Y(w[i].kg));
    doc.setLineWidth(0.2);
    y += 50;
    line(`${nl(w[0].date)}: ${num(w[0].kg, 1)} kg   tot   ${nl(w.at(-1)!.date)}: ${num(w.at(-1)!.kg, 1)} kg`);
  } else line('Nog te weinig metingen voor een lijn.');

  heading('Voeding vandaag');
  const food = eaten(d, today()), plan = dayPlan(d);
  line(`Energie ${num(food.kcal)} van ${num(plan.target)} kcal. Eiwit ${num(food.protein)} g, koolhydraten ${num(food.carbs)} g, vet ${num(food.fat)} g, vezels ${num(food.fiber)} g, zout ${num(food.salt, 1)} g.`);
  const micro = microTotals(mealsOn(d, today()).flatMap((m) => m.items)).total;
  line(MICRO_REF.map((r) => `${r.label} ${num(((micro[r.key] ?? 0) / r.ref) * 100)}%`).join('  ·  '));

  const refl = [...d.reflections].sort((a, b) => a.week.localeCompare(b.week)).at(-1);
  if (refl) { heading(`Laatste weekreflectie (week van ${nl(refl.week)})`); line(`Ging goed: ${refl.good || '-'}`); line(`Lastig: ${refl.hard || '-'}`); line(`Volgende week: ${refl.next || '-'}`); }
  const phase = cyclePhase(d);
  if (phase) { heading('Cyclus'); line(`${phase.label}, dag ${phase.day}${phase.uncertain ? ' (schatting)' : ''}.`); }
  y += 6;
  line('Alle waarden zijn schattingen op basis van je eigen invoer. Dit rapport is geen medisch advies.');
  doc.save(`VYRA-rapport-${today()}.pdf`);
}
