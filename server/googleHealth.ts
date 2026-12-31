// Voorbereiding voor de Google Health API v4 (alleen Node-server, niet getest met een echt account).
// Controleer scopes en gegevenstypen in de officiële documentatie voordat je dit gebruikt.
import type { Express } from 'express';
import { authUrl, createPkce, exchangeCode } from './oauthHelpers';

const SCOPES = ['https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly'];

export function mountGoogleHealth(app: Express) {
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret, GOOGLE_REDIRECT_URI: redirectUri } = process.env;
  const configured = !!(clientId && clientSecret && redirectUri);
  const pending = new Map<string, { verifier: string; at: number }>();
  app.get('/api/google/status', (_req, res) => { res.json({ configured }); });
  if (!configured) return;
  app.get('/api/google/start', (_req, res) => {
    for (const [k, v] of pending) if (Date.now() - v.at > 600000) pending.delete(k);
    const { verifier, challenge, state } = createPkce();
    pending.set(state, { verifier, at: Date.now() });
    res.cookie('vyra_oauth', state, { httpOnly: true, sameSite: 'lax', secure: redirectUri!.startsWith('https'), maxAge: 600000 });
    res.redirect(authUrl({ clientId: clientId!, redirectUri: redirectUri!, scopes: SCOPES, state, challenge }));
  });
  app.get('/api/google/callback', async (req, res) => {
    const state = String(req.query.state ?? '');
    const entry = pending.get(state);
    pending.delete(state);
    if (!entry || !req.headers.cookie?.includes(`vyra_oauth=${state}`)) { res.status(400).type('text').send('Ongeldige of verlopen aanvraag.'); return; }
    try {
      // Het token blijft op de server en wordt hier niet bewaard: dit toont alleen dat de koppeling werkt.
      await exchangeCode({ code: String(req.query.code ?? ''), verifier: entry.verifier, clientId: clientId!, clientSecret: clientSecret!, redirectUri: redirectUri! });
      res.type('text').send('Koppeling gelukt. Je kunt dit venster sluiten.');
    } catch { res.status(502).type('text').send('Koppelen is niet gelukt.'); }
  });
}
