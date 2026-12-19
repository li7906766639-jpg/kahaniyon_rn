import AsyncStorage from '@react-native-async-storage/async-storage';

import { getDoc } from '../fb/rest';

/* Splash photo (app kholte hi 2-3 second poori screen par).
   Creator.html me jo splash photos lagayi jati hain wo Firebase me 'splash' collection me (p0, p1, ...) rehti hain,
   aur app/settings me splashVer (kaunsa version) aur splashCount (kitni photos) likha hota hai.
   Yahan ye photos phone me save hoti hain, taaki agli baar app khulte hi turant dikhein (bina net ke intezaar ke).
   Creator photos badle to splashVer badal jata hai aur app naye wali apne aap utaar leti hai. */

const META = 'kc.splash.meta';
const ERR = 'kc.splash.err';
const P = 'kc.splash.p';
// Itni badi photo phone me save nahi ho sakti (Android ki limit), isliye chhod dete hain
const MAX_ONE = 1800000;

type Meta = { ver: number; n: number; name: string };

async function readMeta(): Promise<Meta | null> {
  try {
    const raw = await AsyncStorage.getItem(META);
    if (!raw) return null;
    const j = JSON.parse(raw);
    if (!j || typeof j !== 'object') return null;
    return { ver: Number(j.ver) || 0, n: Number(j.n) || 0, name: typeof j.name === 'string' ? j.name : '' };
  } catch (e) {
    return null;
  }
}

/// Phone me save photos me se aaj ke liye koi ek (har baar alag). Na ho to null.
export async function loadSplashPick(): Promise<{ photo: string; name: string } | null> {
  const m = await readMeta();
  if (!m || m.n <= 0) return null;
  const order: number[] = [];
  for (let i = 0; i < m.n; i++) order.push(i);
  // thoda phent do (random)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = order[i];
    order[i] = order[j];
    order[j] = t;
  }
  for (const i of order) {
    try {
      const v = await AsyncStorage.getItem(P + i);
      if (v) return { photo: v, name: m.name };
    } catch (e) {
      // agli try karo
    }
  }
  return null;
}

async function saveAll(photos: string[], ver: number, name: string, oldN: number): Promise<void> {
  let n = 0;
  for (const u of photos) {
    if (!u || u.length > MAX_ONE) continue;
    try {
      await AsyncStorage.setItem(P + n, u);
      n++;
    } catch (e) {
      // ye photo save nahi hui, baaki chalne do
    }
  }
  for (let i = n; i < oldN; i++) {
    AsyncStorage.removeItem(P + i).catch(() => {});
  }
  try {
    await AsyncStorage.setItem(META, JSON.stringify({ ver, n, name }));
  } catch (e) {
    // ignore
  }
}

/// Creator ki setting (info) dekho. Photos naye hon to utaar kar phone me save karo.
export async function syncSplash(
  info: Record<string, any>,
  getToken: () => Promise<string | null>,
): Promise<void> {
  try {
    const name = String(info.appName || '').trim();
    const ver = Number(info.splashVer) || 0;
    const count = Math.max(0, Math.min(12, Number(info.splashCount) || 0));
    const inline: string[] = Array.isArray(info.splashPhotos)
      ? info.splashPhotos.filter((x: any) => typeof x === 'string' && x)
      : [];
    const meta = await readMeta();
    const oldN = meta ? meta.n : 0;

    // Purana tareeka: photos seedha settings me hi likhi hon
    if (!ver) {
      if (inline.length) await saveAll(inline, -1, name, oldN);
      return;
    }

    // Wahi version hai, bas naam badla ho to naam badal do
    if (meta && meta.ver === ver) {
      if (name && meta.name !== name) {
        await AsyncStorage.setItem(META, JSON.stringify({ ver: meta.ver, n: meta.n, name }));
      }
      return;
    }

    // Creator ne saari photos hata di
    if (count === 0) {
      await saveAll([], ver, name, oldN);
      return;
    }

    // Nayi photos Firebase ke 'splash' collection se lao
    const tok = await getToken();
    const photos: string[] = [];
    let firstErr = '';
    for (let i = 0; i < count; i++) {
      try {
        const d: any = await getDoc('splash/p' + i, tok);
        if (d && typeof d.url === 'string' && d.url) photos.push(d.url);
        else if (!firstErr) firstErr = 'photo ka link khali';
      } catch (e: any) {
        // ye photo nahi aayi
        if (!firstErr) firstErr = String((e && (e.code || e.message)) || 'photo nahi aayi').slice(0, 60);
      }
    }
    // Kuch bhi na aaye (net ya permission ki dikkat) to purani photos rehne do
    if (!photos.length) {
      AsyncStorage.setItem(ERR, firstErr || 'photos nahi mili').catch(() => {});
      return;
    }
    AsyncStorage.removeItem(ERR).catch(() => {});
    await saveAll(photos, ver, name, oldN);
  } catch (e: any) {
    // splash na aaye to bhi app chale
    AsyncStorage.setItem(ERR, String((e && (e.code || e.message)) || 'galti').slice(0, 60)).catch(() => {});
  }
}

/// Profile screen ke neeche dikhane ke liye: creator ne kitni photos bheji, phone me kitni save hain, aur galti agar ho.
export async function splashStatus(cloudCount: number): Promise<string> {
  const m = await readMeta();
  const n = m ? m.n : 0;
  let err = '';
  try {
    err = (await AsyncStorage.getItem(ERR)) || '';
  } catch (e) {
    // kuch nahi
  }
  return 'cloud me ' + cloudCount + ', phone me ' + n + (n === 0 && err ? ' (' + err + ')' : '');
}
