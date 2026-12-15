import * as Speech from 'expo-speech';

/* Awaaz mein sunao: phone ki apni awaaz (index.html ke speakMsg jaisa).
   Pehle Hindi awaaz, na mile to English, phir koi bhi. female/male ka chunav naam se. */

type Gender = 'male' | 'female';

const cache: Partial<Record<Gender, Speech.Voice>> = {};

async function pickVoice(gender: Gender): Promise<Speech.Voice | null> {
  const old = cache[gender];
  if (old) return old;
  let voices: Speech.Voice[] = [];
  try {
    voices = await Speech.getAvailableVoicesAsync();
  } catch (e) {
    voices = [];
  }
  if (!voices.length) return null;
  const hi = voices.filter((v) => /^hi/i.test(v.language || ''));
  const pool = hi.length ? hi : voices.filter((v) => /^en/i.test(v.language || ''));
  const list = pool.length ? pool : voices;
  let v: Speech.Voice | undefined;
  if (gender === 'male') {
    v =
      list.find((x) => /male/i.test(x.name || '') && !/female/i.test(x.name || '')) ||
      list.find((x) => !/female|woman/i.test(x.name || '')) ||
      list[0];
  } else {
    v =
      list.find((x) => /female|woman|women/i.test(x.name || '')) ||
      list.find((x) => !/\bmale\b/i.test(x.name || '')) ||
      list[0];
  }
  if (v) cache[gender] = v;
  return v || null;
}

export function stopSpeech(): void {
  try {
    Speech.stop();
  } catch (e) {
    // kuch nahi
  }
}

/// Text bolo. Khatam ho to onDone, rok di jaye to bhi onDone, galti ho to onError.
export async function speakText(
  raw: string,
  opts: {
    gender?: string;
    rate?: number;
    onDone: () => void;
    onError: () => void;
  },
): Promise<void> {
  const text = String(raw || '').replace(/\*/g, '').trim();
  if (!text) {
    opts.onDone();
    return;
  }
  const gender: Gender = opts.gender === 'male' ? 'male' : 'female';
  const v = await pickVoice(gender);
  const rate = Number(opts.rate);
  Speech.speak(text, {
    language: (v && v.language) || 'hi-IN',
    voice: v ? v.identifier : undefined,
    rate: rate > 0 ? rate : 1,
    pitch: gender === 'male' ? 0.95 : 1.05,
    onDone: opts.onDone,
    onStopped: opts.onDone,
    onError: opts.onError,
  });
}
