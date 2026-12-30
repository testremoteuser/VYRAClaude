import test from 'node:test';
import assert from 'node:assert/strict';
import { assertSafeUrl, isPublicIp, parseRecipe, importRecipe } from '../server/recipeParser';
import { parseIngredient, firstUrl } from '../shared/recipe';
import { bmr, dayPlan, activityKcal } from '../src/lib/calc';
import { emptyData, parseData } from '../src/lib/storage';
import { importHealth } from '../src/lib/health';
import type { Profile } from '../src/types';

const p: Profile = { name: 'Test', sex: 'vrouw', age: 35, heightCm: 164, startWeight: 90, targetWeight: 70, activityLevel: 'licht', deficit: 500, stepGoal: 6000, waterGoal: 2000, cycleLength: 28, cyclePattern: 'geen_cyclus' };

test('SSRF: afgeschermde adressen worden geweigerd', () => {
  for (const u of ['http://localhost/', 'http://127.0.0.1/', 'http://10.1.2.3/', 'http://169.254.169.254/', 'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://2130706433/', 'http://0x7f.1/', 'ftp://voorbeeld.nl/', 'http://voorbeeld.nl:8080/', 'http://a:b@voorbeeld.nl/', 'http://intranet/', 'http://x.localhost./'])
    assert.throws(() => assertSafeUrl(u), undefined, u);
  assert.equal(isPublicIp('93.184.216.34'), true);
  assert.equal(isPublicIp('192.168.1.1'), false);
  assert.equal(isPublicIp('fd00::1'), false);
  assert.equal(isPublicIp('2a00:1450:400e::200e'), true);
});

test('SSRF: DNS die naar 127.0.0.1 wijst wordt geweigerd', async () => {
  delete process.env.GEMINI_API_KEY;
  await assert.rejects(importRecipe('http://127.0.0.1.nip.io/recept'));
});

test('recept uit JSON-LD, met trailing comma en entiteiten', () => {
  const html = `<script type="application/ld+json">{"@graph":[{"@type":"Recipe","name":"Pasta &amp; groente","recipeYield":"4 personen","totalTime":"PT25M","recipeIngredient":["200 g pasta","1 ui",],"nutrition":{"calories":"450 kcal","sodiumContent":"400 mg"}}]}</script>`;
  const r = parseRecipe(html, 'https://voorbeeld.nl')!;
  assert.equal(r.title, 'Pasta & groente');
  assert.equal(r.servings, 4);
  assert.equal(r.time, '25 min');
  assert.equal(r.nutrition?.salt, 1);
  assert.equal(r.ingredients.length, 2);
});

test('ingrediënten en links', () => {
  assert.equal(parseIngredient('200 g volkorenpasta').grams, 200);
  assert.equal(parseIngredient('2 el olijfolie').grams, 30);
  assert.equal(parseIngredient('1,5 liter bouillon').grams, 1500);
  assert.equal(parseIngredient('½ komkommer').grams, 175);
  assert.equal(parseIngredient('2 eieren').grams, 110);
  assert.equal(firstUrl('Kijk! https://voorbeeld.nl/r/1). Lekker'), 'https://voorbeeld.nl/r/1');
});

test('berekeningen', () => {
  assert.equal(Math.round(bmr(p, 90)), 1589);
  const d = { ...emptyData(), profile: p };
  assert.equal(dayPlan(d).target, Math.round(1589 * 1.375 - 500) );
  const small = { ...emptyData(), profile: { ...p, heightCm: 150, age: 70, startWeight: 50, activityLevel: 'thuis' as const, deficit: 750 } };
  assert.ok(dayPlan(small).target >= Math.min(1200, Math.round(dayPlan(small).maintenance)));
  assert.equal(activityKcal(p, 90, 'Rust', 'matig', 60), 0);
});

test('kapotte back-up wordt geweigerd', () => {
  assert.equal(parseData({ version: 1, meals: 'x' }), null);
  assert.equal(parseData({ version: 1, meals: [{ items: [{}] }] }), null);
  assert.ok(parseData(emptyData()));
});

test('Google Fit CSV en Samsung CSV', async () => {
  const g = await importHealth(new File(['Date,Calories (kcal),Step count\n2026-12-01,2100,5432\n'], 'Daily activity metrics.csv'));
  assert.equal(g.days['2026-12-01'].steps, 5432);
  const s = await importHealth(new File(['com.samsung.shealth.tracker.pedometer_day_summary,1,1\nstep_count,day_time,calorie\n7000,1798761600000,200\n'], 'com.samsung.shealth.tracker.pedometer_day_summary.csv'));
  assert.equal(s.days['2027-01-01'].steps, 7000);
});
