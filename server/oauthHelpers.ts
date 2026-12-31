import { createHash, randomBytes } from 'node:crypto';

const b64 = (b: Buffer) => b.toString('base64url');
export function createPkce() {
  const verifier = b64(randomBytes(32));
  return { verifier, challenge: b64(createHash('sha256').update(verifier).digest()), state: b64(randomBytes(16)) };
}

export function authUrl(o: { clientId: string; redirectUri: string; scopes: string[]; state: string; challenge: string }) {
  const q = new URLSearchParams({
    client_id: o.clientId, redirect_uri: o.redirectUri, response_type: 'code', scope: o.scopes.join(' '),
    state: o.state, code_challenge: o.challenge, code_challenge_method: 'S256', access_type: 'online', prompt: 'consent',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export async function exchangeCode(o: { code: string; verifier: string; clientId: string; clientSecret: string; redirectUri: string }) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ code: o.code, code_verifier: o.verifier, client_id: o.clientId, client_secret: o.clientSecret, redirect_uri: o.redirectUri, grant_type: 'authorization_code' }),
  });
  if (!res.ok) throw new Error(`Token ophalen mislukt (${res.status})`);
  return (await res.json()) as { access_token: string; expires_in: number };
}
