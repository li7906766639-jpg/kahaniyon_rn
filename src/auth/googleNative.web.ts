/* Web preview me Google login (Google ka popup). Android me googleNative.ts chalta hai. */

export type GoogleCred =
  | { cancelled: true }
  | { cancelled?: false; kind: 'id_token' | 'access_token'; token: string };

const SRC = 'https://accounts.google.com/gsi/client';

function loaded(): any {
  const w: any = globalThis;
  return w.google && w.google.accounts && w.google.accounts.oauth2 ? w.google : null;
}

function load(): Promise<any> {
  const g = loaded();
  if (g) return Promise.resolve(g);
  return new Promise((resolve, reject) => {
    const w: any = globalThis;
    const s = w.document.createElement('script');
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve(w.google);
    s.onerror = () => reject(new Error('GOOGLE_SCRIPT'));
    w.document.head.appendChild(s);
  });
}

/// Screen khulte hi Google ki script pehle se mangwa lo, taaki button dabate hi popup khule.
export function preloadGoogle(): void {
  load().catch(() => {});
}

function run(g: any, webClientId: string): Promise<GoogleCred> {
  return new Promise((resolve, reject) => {
    const client = g.accounts.oauth2.initTokenClient({
      client_id: webClientId,
      scope: 'openid email profile',
      callback: (resp: any) => {
        if (resp && resp.access_token) resolve({ kind: 'access_token', token: resp.access_token });
        else reject(new Error((resp && resp.error) || 'GOOGLE_NO_TOKEN'));
      },
      error_callback: (err: any) => {
        if (err && err.type === 'popup_closed') resolve({ cancelled: true });
        else reject(new Error((err && err.type) || 'GOOGLE_ERROR'));
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });
}

export function googleCredential(webClientId: string): Promise<GoogleCred> {
  const g = loaded();
  // script pehle se aayi ho to bina ruke popup kholo (warna browser popup rok deta hai)
  if (g) return run(g, webClientId);
  return load().then((gg) => run(gg, webClientId));
}
