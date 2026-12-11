import { FB_CONFIG } from './fbConfig';

/* Firebase se seedhe REST API ke zariye baat (Firebase ka JS SDK Expo ke saath dikkat deta hai).
   Login, coins aur settings wahi Firebase project use karte hain jo index.html karti hai. */

const IDT = 'https://identitytoolkit.googleapis.com/v1';
const STS = 'https://securetoken.googleapis.com/v1/token';
const DB = 'projects/' + FB_CONFIG.projectId + '/databases/(default)/documents';
const FS = 'https://firestore.googleapis.com/v1/' + DB;

export const COIN_COST = 10;
export const WELCOME_COINS = 100;

export type Session = {
  uid: string;
  email: string;
  idToken: string;
  refreshToken: string;
  expiresAt: number; // ms
};

export class FbError extends Error {
  code: string;
  status: number;
  constructor(code: string, status: number, message?: string) {
    super(message || code);
    this.code = code;
    this.status = status;
  }
}

const AUTH_MSG: Record<string, string> = {
  EMAIL_EXISTS: 'Ye email pehle se registered hai, Login try karo.',
  INVALID_PASSWORD: 'Password galat hai.',
  EMAIL_NOT_FOUND:
    'Is email se koi account nahi mila. Sahi email daalo ya "Naya account banao" dabao.',
  INVALID_LOGIN_CREDENTIALS:
    'Email ya password galat hai. Pehli baar ho to "Naya account banao" dabao.',
  INVALID_EMAIL: 'Email sahi format mein nahi hai.',
  MISSING_PASSWORD: 'Password daalo.',
  WEAK_PASSWORD: 'Password kam se kam 6 letters ka rakho.',
  TOO_MANY_ATTEMPTS_TRY_LATER:
    'Bahut zyada koshish ho gayi. Thodi der baad dobara try karo, ya "Password bhool gaye?" dabao.',
  USER_DISABLED: 'Ye account band kar diya gaya hai.',
  OPERATION_NOT_ALLOWED:
    'Email-password login Firebase mein chalu nahi hai. Firebase Console, Authentication, Sign-in method mein Email/Password chalu karo.',
  INVALID_IDP_RESPONSE:
    'Google ka login Firebase ne nahi mana. Web client ID sahi hai ya nahi, ye check karo.',
  INVALID_IDP_RESPONSE_AUDIENCE:
    'Google ka login Firebase ne nahi mana. Web client ID sahi hai ya nahi, ye check karo.',
  FEDERATED_USER_ID_ALREADY_LINKED: 'Ye Google account kisi aur account se juda hua hai.',
  ADMIN_ONLY_OPERATION: 'Firebase me Google sign-in abhi chalu nahi hai.',
  API_KEY_HTTP_REFERRER_BLOCKED:
    'Firebase API key is jagah se call rokti hai. Firebase key ki restrictions check karo.',
};

/// Error ko aam bhasha me badlo (Firebase, network, ya kuch aur).
export function authMessage(e: unknown): string {
  if (e instanceof FbError) {
    return AUTH_MSG[e.code] || 'Kuch galat ho gaya (' + e.code + '), dobara try karo.';
  }
  return 'Internet check karo aur dobara try karo.';
}

async function readJson(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch (e) {
    return null;
  }
}

function errFrom(res: Response, j: any): FbError {
  const e = j && j.error;
  const raw = (e && (e.message || e.status)) || 'HTTP_' + res.status;
  const token = String(raw).split(' : ')[0].split(':')[0].trim();
  // Login ki galti ka code "message" me hota hai (EMAIL_EXISTS), Firestore ki galti ka "status" me
  const code = /^[A-Z][A-Z0-9_]+$/.test(token) ? token : (e && e.status) || token || 'UNKNOWN';
  return new FbError(String(code), res.status, String(raw));
}

async function idtPost(path: string, body: object): Promise<any> {
  const res = await fetch(IDT + '/' + path + '?key=' + encodeURIComponent(FB_CONFIG.apiKey), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await readJson(res);
  if (!res.ok) throw errFrom(res, j);
  return j;
}

function sessionFrom(j: any, now: number): Session {
  return {
    uid: j.localId,
    email: j.email,
    idToken: j.idToken,
    refreshToken: j.refreshToken,
    expiresAt: now + Number(j.expiresIn || 3600) * 1000,
  };
}

export async function signUpEmail(email: string, password: string, now = Date.now()): Promise<Session> {
  const j = await idtPost('accounts:signUp', { email, password, returnSecureToken: true });
  return sessionFrom(j, now);
}

export async function signInEmail(email: string, password: string, now = Date.now()): Promise<Session> {
  const j = await idtPost('accounts:signInWithPassword', { email, password, returnSecureToken: true });
  return sessionFrom(j, now);
}

export type GoogleKind = 'id_token' | 'access_token';

/// Google ke token se Firebase me login (REST: accounts:signInWithIdp).
export async function signInWithGoogle(
  kind: GoogleKind,
  token: string,
  now = Date.now(),
): Promise<{ session: Session; displayName: string; isNew: boolean }> {
  const j = await idtPost('accounts:signInWithIdp', {
    postBody: kind + '=' + encodeURIComponent(token) + '&providerId=google.com',
    requestUri: 'http://localhost',
    returnIdpCredential: true,
    returnSecureToken: true,
  });
  return {
    session: sessionFrom(j, now),
    displayName: String(j.displayName || j.fullName || ''),
    isNew: !!j.isNewUser,
  };
}

export async function sendPasswordReset(email: string): Promise<void> {
  await idtPost('accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email });
}

/// Purana token expire hone se pehle naya token lo.
export async function refreshSession(s: Session, now = Date.now()): Promise<Session> {
  const res = await fetch(STS + '?key=' + encodeURIComponent(FB_CONFIG.apiKey), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(s.refreshToken),
  });
  const j = await readJson(res);
  if (!res.ok) throw errFrom(res, j);
  return {
    uid: j.user_id || s.uid,
    email: s.email,
    idToken: j.id_token,
    refreshToken: j.refresh_token || s.refreshToken,
    expiresAt: now + Number(j.expires_in || 3600) * 1000,
  };
}

/* ---------------- Firestore ---------------- */

/// Firestore ki value ko aam JS value me badlo.
export function fsDecode(v: any): any {
  if (!v || typeof v !== 'object') return null;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return !!v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) return fsFields((v.mapValue && v.mapValue.fields) || {});
  if ('arrayValue' in v) return ((v.arrayValue && v.arrayValue.values) || []).map(fsDecode);
  return null;
}

export function fsFields(fields: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  Object.keys(fields || {}).forEach((k) => {
    out[k] = fsDecode(fields[k]);
  });
  return out;
}

function fsEncode(v: any): any {
  if (typeof v === 'number') {
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (typeof v === 'boolean') return { booleanValue: v };
  if (v === null || v === undefined) return { nullValue: null };
  return { stringValue: String(v) };
}

function authHeaders(idToken?: string | null): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) h.Authorization = 'Bearer ' + idToken;
  return h;
}

/// Ek document padho. Na mile to null.
export async function getDoc(path: string, idToken?: string | null): Promise<Record<string, any> | null> {
  const res = await fetch(FS + '/' + path, { headers: authHeaders(idToken) });
  if (res.status === 404) return null;
  const j = await readJson(res);
  if (!res.ok) throw errFrom(res, j);
  return fsFields((j && j.fields) || {});
}

/// User ke coins. Document na ho to null (matlab naya user).
export async function getUserCoins(uid: string, idToken: string): Promise<number | null> {
  const d = await getDoc('users/' + uid, idToken);
  if (!d) return null;
  return Number(d.coins) || 0;
}

/// Naye user ko welcome coins ke saath document banao (index.html ke ref.set jaisa).
export async function createUserDoc(uid: string, coins: number, idToken: string, now = Date.now()): Promise<void> {
  const body = {
    fields: {
      coins: fsEncode(coins),
      createdAt: fsEncode(now),
      updatedAt: fsEncode(now),
    },
  };
  const res = await fetch(FS + '/users/' + uid, {
    method: 'PATCH',
    headers: authHeaders(idToken),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw errFrom(res, await readJson(res));
}

/// Coins kaato (index.html ke update + increment jaisa).
export function spendBody(uid: string, amount: number, now = Date.now()): object {
  const name = DB + '/users/' + uid;
  return {
    writes: [
      {
        update: { name, fields: { updatedAt: fsEncode(now) } },
        updateMask: { fieldPaths: ['updatedAt'] },
        updateTransforms: [{ fieldPath: 'coins', increment: { integerValue: String(-Math.abs(amount)) } }],
        currentDocument: { exists: true },
      },
    ],
  };
}

export async function spendCoinsRest(uid: string, amount: number, idToken: string): Promise<void> {
  const res = await fetch(FS + ':commit', {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify(spendBody(uid, amount)),
  });
  if (!res.ok) throw errFrom(res, await readJson(res));
}

/// Naya document jodo (auto id). Report bhejne ke liye (index.html ke reports.add jaisa).
export async function addDoc(
  collection: string,
  data: Record<string, any>,
  idToken?: string | null,
): Promise<void> {
  const fields: Record<string, any> = {};
  Object.keys(data).forEach((k) => {
    fields[k] = fsEncode(data[k]);
  });
  const res = await fetch(FS + '/' + collection, {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) throw errFrom(res, await readJson(res));
}

/// Account kab bana (ms me), 0 agar pata na chale.
export async function lookupCreatedAt(idToken: string): Promise<number> {
  const j = await idtPost('accounts:lookup', { idToken });
  const u = j && j.users && j.users[0];
  return Number(u && u.createdAt) || 0;
}

/// Is user ki saari payments (Purchase History ke liye).
export async function queryPaymentsByUid(uid: string, idToken: string): Promise<Record<string, any>[]> {
  const res = await fetch(FS + ':runQuery', {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'payments' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'uid' },
            op: 'EQUAL',
            value: { stringValue: uid },
          },
        },
      },
    }),
  });
  const j = await readJson(res);
  if (!res.ok) throw errFrom(res, Array.isArray(j) ? j[0] : j);
  return (Array.isArray(j) ? j : [])
    .filter((x: any) => x && x.document)
    .map((x: any) => fsFields(x.document.fields || {}));
}

/// Kisi bhi document ko banao ya poora badlo (payments/<UTR> ke liye).
export async function setDocData(
  path: string,
  data: Record<string, any>,
  idToken: string,
): Promise<void> {
  const fields: Record<string, any> = {};
  Object.keys(data).forEach((k) => {
    fields[k] = fsEncode(data[k]);
  });
  const res = await fetch(FS + '/' + path, {
    method: 'PATCH',
    headers: authHeaders(idToken),
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) throw errFrom(res, await readJson(res));
}
