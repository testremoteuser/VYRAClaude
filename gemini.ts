export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function askGemini<T>(parts: unknown[], tools: unknown[]): Promise<{ data: T; sources: { title: string; url: string }[] }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new HttpError(503, 'Online herkenning is niet ingesteld op de server (GEMINI_API_KEY ontbreekt). Gebruik ‘Offline schatten’ of voeg de maaltijd handmatig toe.');
  const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ role: 'user', parts }], tools, store: false }),
    signal: AbortSignal.timeout(50000),
  });
  if (!res.ok) {
    console.error('Herkenningsdienst', res.status, (await res.text()).slice(0, 500));
    throw new HttpError(502, res.status === 429 ? 'De online dienst zit even aan zijn limiet. Probeer het later.' : 'De online dienst gaf een fout. Probeer het later nog eens.');
  }
  const json: any = await res.json();
  const cand = json.candidates?.[0];
  const text: string = (cand?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('');
  const body = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  let data: T;
  try { data = JSON.parse(body); } catch { throw new HttpError(502, 'Het antwoord van de online dienst kon niet gelezen worden. Probeer het nog eens.'); }
  const sources = (cand?.groundingMetadata?.groundingChunks ?? [])
    .map((c: any) => ({ title: String(c.web?.title ?? ''), url: String(c.web?.uri ?? '') }))
    .filter((s: { url: string }) => s.url.startsWith('https://')).slice(0, 6);
  return { data, sources };
}
