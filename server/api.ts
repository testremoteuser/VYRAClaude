// Gedeelde afhandeling voor Netlify Functions en de Node-server.
import { importRecipe } from './recipeParser';
import { analyzeMeal } from './mealAnalyzer';
import { HttpError } from './gemini';

const hits = new Map<string, number[]>();
/** Eenvoudige rem per IP (per serverinstantie), zodat een ander je sleutel niet snel leeg kan trekken. */
function limit(ip: string) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 60000);
  if (list.length >= 12) throw new HttpError(429, 'Even rustig aan: probeer het over een minuut opnieuw.');
  hits.set(ip, [...list, now]);
}

export async function handle(route: 'recipe' | 'meal', body: unknown, meta: { ip: string; origin?: string | null; host?: string | null }) {
  try {
    if (meta.origin && new URL(meta.origin).host !== meta.host) throw new HttpError(403, 'Niet toegestaan.');
    limit(meta.ip);
    const b = (body ?? {}) as Record<string, unknown>;
    return { status: 200, body: route === 'recipe' ? await importRecipe(b.url) : await analyzeMeal(b.image) };
  } catch (e) {
    if (e instanceof HttpError) return { status: e.status, body: { error: e.message } };
    console.error(e);
    return { status: 500, body: { error: 'Er ging iets mis bij de server. Probeer het later nog eens.' } };
  }
}

export async function netlifyHandler(route: 'recipe' | 'meal', req: Request, ip: string) {
  if (req.method !== 'POST') return Response.json({ error: 'Alleen POST is toegestaan.' }, { status: 405 });
  const body = await req.json().catch(() => null);
  const url = new URL(req.url);
  const r = await handle(route, body, { ip, origin: req.headers.get('origin'), host: req.headers.get('host') ?? url.host });
  return Response.json(r.body, { status: r.status });
}
