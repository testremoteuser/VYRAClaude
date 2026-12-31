const STATIC_HINT = 'Deze functie heeft de VYRA-serverfuncties nodig. De app draait nu als statische versie. Publiceer het hele project via Netlify (niet alleen de map dist) of start de Node-server. Alle andere onderdelen werken gewoon.';

export async function postApi<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
  } catch {
    throw new Error(navigator.onLine ? 'De server reageerde niet op tijd. Probeer het zo nog eens.' : 'Je bent offline. Probeer het weer zodra je verbinding hebt.');
  }
  if (!res.headers.get('content-type')?.includes('application/json')) throw new Error(STATIC_HINT);
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Er ging iets mis bij de server.');
  return json as T;
}
