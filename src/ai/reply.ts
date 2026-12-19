import { Chat, fixStars } from '../data/chats';
import type { Story } from '../types';
import { AI_CONFIG } from './aiConfig';
import {
  buildHistory,
  dropNarration,
  GEMINI_SAFETY,
  geminiWhy,
  looksCut,
  stripUserParts,
  systemPrompt,
  tidyReply,
  toGeminiContents,
  trimCut,
} from './ported';

/* AI ka jawab: aapke Worker se, wahi prompt aur wahi saaf-safai jo index.html me hai.
   Jawab poora aane tak intezaar hota hai, aur network toot jaye to apne aap dobara koshish hoti hai.

   NAYA: jawab beech me kat jaye (network ya length limit) to AI se bacha hua hissa
   apne aap likhwaya jata hai (4 baar tak), bilkul index.html ke streamCompletion jaisa.
   Aur agar jawab me sirf narration aaye (bole hue shabd na hon) to dialogue bhi likhwaya jata hai. */

export type ReplyCtx = {
  name: string;
  info: Record<string, any>;
  getToken: () => Promise<string | null>;
};

export type ReplyOpts = {
  onRetry?: (attempt: number) => void;
  sleep?: (ms: number) => Promise<void>;
  maxTry?: number;
  wholeMs?: number;
  /// Server ka pehla jawab itni der me na aaye to rok kar dobara try (network atka hua)
  headMs?: number;
};

export type ReplyResult = {
  text: string;
  /// Worker ne coins khud kaat liye (X-Coins-Charged)
  charged: boolean;
  /// Khali = jawab poora. Nahi to wajah (jawab adhoora reh gaya)
  cut: string;
};

class AiError extends Error {
  status?: number;
  timeout?: boolean;
}

const NET_WHOLE_MS = 90000;
const NET_HEAD_MS = 25000;
const MAX_TRY = 8;
const BACKOFF = [600, 1200, 2000, 3500, 5000, 7000, 9000];

/// Adhoora jawab poora karwane ki koshish (index.html me bhi 4)
const MAX_CONT = 4;
/// Bacha hua hissa likhwane ke baad bhi jawab adhoora ho to poora naya jawab itni baar dobara mangwao
const MAX_RECUT = 2;
/// Ek continue request ka waqt
const CONT_MS = 60000;
/// true = sirf narration aaye to dialogue bhi likhwao. false = band.
const FIX_NARR_ONLY = true;
const MAX_NARR_FIX = 2;

const netErr = (): AiError => {
  const e = new AiError('Network slow hai') as any;
  e.isNet = true;
  e.timeout = true;
  return e;
};

/// Worker/Gemini ki error ko aam bhasha me badlo (index.html ke apiError jaisa).
export function apiError(status: number, msg: string): AiError {
  const hint: Record<number, string> = {
    401: 'Login ya API key ka masla hai. Dobara login karo.',
    402: 'Account ka balance khatam hai.',
    403: 'Is account ko chat ki permission nahi hai.',
    429: 'Bahut zyada requests. Thodi der ruk kar dobara try karo.',
  };
  if ((status === 401 || status === 402) && /^Kahaniyon:/.test(msg || '')) {
    const e0 = new AiError(msg.replace(/^Kahaniyon:\s*/, ''));
    e0.status = status;
    return e0;
  }
  const err = new AiError(hint[status] || 'Server error ' + status + (msg ? ': ' + msg : ''));
  err.status = status;
  return err;
}

const isTransient = (e: any): boolean =>
  !!(e && (e.isNet || [429, 500, 502, 503, 504].indexOf(e.status) >= 0));

/// Gemini ke SSE text se jawab, finish aur block nikaalo.
export function parseSse(body: string): { out: string; finish: string; block: string } {
  let out = '';
  let finish = '';
  let block = '';
  String(body || '')
    .split('\n')
    .forEach((ln) => {
      const l = ln.trim();
      if (l.indexOf('data:') !== 0) return;
      const d = l.slice(5).trim();
      if (!d) return;
      try {
        const j = JSON.parse(d);
        const cd = j.candidates && j.candidates[0];
        if (j.promptFeedback && j.promptFeedback.blockReason) block = j.promptFeedback.blockReason;
        if (cd && cd.finishReason) finish = cd.finishReason;
        const p =
          cd &&
          cd.content &&
          cd.content.parts &&
          cd.content.parts
            .filter((x: any) => !x.thought)
            .map((x: any) => x.text || '')
            .join('');
        if (p) out += p;
      } catch (e) {
        // adhoori line ignore
      }
    });
  return { out, finish, block };
}

/// Ek baar AI ko bhejo.
async function requestOnce(
  story: Story,
  chat: Chat,
  ctx: ReplyCtx,
  wholeMs: number,
  headMs: number,
): Promise<{ raw: string; charged: boolean }> {
  const c: any = chat;
  const system = systemPrompt(story, c, { name: ctx.name, info: ctx.info });
  const history = buildHistory(story, c, null, { name: ctx.name });
  const url =
    AI_CONFIG.base +
    '/models/' +
    encodeURIComponent(AI_CONFIG.model) +
    ':streamGenerateContent?alt=sse&key=' +
    encodeURIComponent(AI_CONFIG.key);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (AI_CONFIG.key === 'via-app') {
    const tok = await ctx.getToken();
    if (tok) headers.Authorization = 'Bearer ' + tok;
  }
  const ac = new AbortController();
  let timedOut = false;
  let headOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ac.abort();
  }, wholeMs);
  // server se pehla jawab hi na aaye (network atka) to jaldi rok kar dobara
  const headTimer = setTimeout(() => {
    headOut = true;
    ac.abort();
  }, headMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      signal: ac.signal,
      body: JSON.stringify({
        contents: toGeminiContents(history),
        systemInstruction: { parts: [{ text: system }] },
        generationConfig: { temperature: 1.1, maxOutputTokens: 8192 },
        safetySettings: GEMINI_SAFETY,
      }),
    });
    if (!res.ok) {
      let msg = '';
      try {
        const j = await res.json();
        msg = (j && j.error && j.error.message) || '';
      } catch (e) {
        // koi message nahi
      }
      throw apiError(res.status, msg);
    }
    clearTimeout(headTimer);
    const charged = !!res.headers.get('X-Coins-Charged');
    const raw = await res.text();
    return { raw, charged };
  } catch (e: any) {
    if (headOut && !timedOut) {
      const h: any = new AiError('Network slow hai');
      h.isNet = true; // timeout flag nahi: aise atkne par kai baar dobara koshish
      throw h;
    }
    if (timedOut) throw netErr();
    if (e instanceof TypeError || (e && e.name === 'AbortError')) {
      const n: any = new AiError('Network slow hai');
      n.isNet = true;
      throw n;
    }
    throw e;
  } finally {
    clearTimeout(timer);
    clearTimeout(headTimer);
  }
}

/* ---------- adhoora jawab poora karwana (index.html ke streamCompletion jaisa) ---------- */

type ContRes = { more: string; finish: string; charged: boolean };

/// AI ko purana jawab (base) dikhakar ek note bhejo, aur uska jawab (more) lo.
async function continueOnce(
  story: Story,
  chat: Chat,
  ctx: ReplyCtx,
  base: string,
  note: string,
  ms: number,
): Promise<ContRes> {
  const c: any = chat;
  const system = systemPrompt(story, c, { name: ctx.name, info: ctx.info });
  const history = buildHistory(story, c, null, { name: ctx.name });
  const contents: any[] = (toGeminiContents(history) as any[]).concat([
    { role: 'model', parts: [{ text: base }] },
    { role: 'user', parts: [{ text: note }] },
  ]);
  const url =
    AI_CONFIG.base +
    '/models/' +
    encodeURIComponent(AI_CONFIG.model) +
    ':generateContent?key=' +
    encodeURIComponent(AI_CONFIG.key);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (AI_CONFIG.key === 'via-app') {
    const tok = await ctx.getToken();
    if (tok) headers.Authorization = 'Bearer ' + tok;
  }
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      signal: ac.signal,
      body: JSON.stringify({
        contents,
        systemInstruction: { parts: [{ text: system }] },
        generationConfig: { temperature: 1.1, maxOutputTokens: 8192 },
        safetySettings: GEMINI_SAFETY,
      }),
    });
    if (!res.ok) throw apiError(res.status, '');
    const charged = !!res.headers.get('X-Coins-Charged');
    const j = await res.json();
    const cd = j.candidates && j.candidates[0];
    const more =
      cd && cd.content && cd.content.parts
        ? cd.content.parts
            .filter((x: any) => !x.thought)
            .map((x: any) => x.text || '')
            .join('')
        : '';
    return { more, finish: (cd && cd.finishReason) || '', charged };
  } finally {
    clearTimeout(timer);
  }
}

const normL = (s: string): string => String(s).toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, '');

/// Adhoore jawab (base) ke aage ka hissa (more) saaf tarah jodo. null = hissa kaam ka nahi, dobara maango.
function joinCont(base: string, more: string): string | null {
  try {
    let m = String(more).replace(/^\s*<END>\s*/i, '');
    if (!m.trim()) return null;
    const mx = Math.min(base.length, m.length, 400);
    for (let k = mx; k >= 12; k--) {
      if (base.endsWith(m.slice(0, k))) {
        m = m.slice(k);
        break;
      }
    }
    const bt = base.replace(/\s+$/, '');
    const i = bt.lastIndexOf('\n\n');
    const tail = i < 0 ? bt : bt.slice(i + 2);
    const a = normL(tail).slice(0, 24);
    const b = normL(m).slice(0, a.length);
    if (a.length >= 10 && a === b) return (i < 0 ? '' : bt.slice(0, i + 2)) + m.replace(/^\s+/, '');
    if (looksCut(tail) && (tail.match(/\*/g) || []).length % 2 === 0 && /^\s*\*/.test(m)) return null;
    return base + m;
  } catch (e) {
    return base + more;
  }
}

/// Jawab adhoora hone par AI ko jo note jata hai (index.html wala hi).
const contNote = (tl: string): string =>
  '(SYSTEM NOTE, kahani ka hissa nahi: tumhara pichhla jawab network ki wajah se in akhri shabdon par ruk gaya tha: \u00AB' +
  tl +
  '\u00BB. Ab SIRF bacha hua hissa likho jo in shabdon ke TURANT BAAD judega: agar koi shabd ya line adhoori hai to usi ko wahin se poora karo, phir baat poori karke jawab khatam karo. Pehle ka kuch bhi dohrao mat, adhoori baat poori hone se pehle nayi narration ya naya paragraph shuru mat karo, aur narration ke * star ki jodi sahi rakho. Agar jawab pehle se poora tha to sirf <END> likho. Is note ka zikr mat karo.)';

/// Jab jawab me sirf narration ho, tab AI ko jo note jata hai.
const DIALOGUE_NOTE =
  '(SYSTEM NOTE, kahani ka hissa nahi: tumhare pichhle jawab me sirf narration thi, character ke bole hue shabd (dialogue) nahi the. Ab SIRF wo bole hue shabd (dialogue) likho jo is narration ke TURANT BAAD aate hain: character kya kehta hai, seedhi baat me, bina * ke. Narration dohrao mat aur naya scene shuru mat karo. Is note ka zikr mat karo.)';

const cutOf = (out: string, finish: string): string =>
  !finish ? (looksCut(out) ? 'CONNECTION' : '') : finish === 'STOP' ? '' : finish;

/// Kya jawab me sirf narration (* * ke beech) hai aur bole hue shabd bilkul nahi?
export function onlyNarration(t: string): boolean {
  const x = String(t || '');
  if (!/\*[^*]+\*/.test(x)) return false;
  const rest = x.replace(/\*[^*]*\*/g, ' ');
  return !/[A-Za-z0-9\u0900-\u097F]/.test(rest);
}

/// Poora jawab saaf karo (index.html jaisa: user ke hisse hatao, dohrai baat hatao, narration theek karo).
function cleanReply(out: string, cut: string, story: Story, chat: Chat, name: string): string {
  const full = cut ? trimCut(out) : out;
  const t1 = tidyReply(stripUserParts(full, name), chat as any, null);
  const text = story.narr === false ? dropNarration(t1) : fixStars(t1);
  if (!String(text).trim()) throw new AiError('AI ne kuch nahi likha. Dobara koshish karo.');
  return String(text).trim();
}

/// SSE se saaf jawab. (Purane code ke liye jaisa tha waisa hi rakha hai.)
export function finalizeReply(
  raw: string,
  story: Story,
  chat: Chat,
  name: string,
): string {
  const { out, finish, block } = parseSse(raw);
  if (!out.trim()) {
    const why = geminiWhy({ block, finish });
    if (why) throw new AiError(why + ' Dobara koshish karo ya message thoda badal ke bhejo.');
    throw new AiError('AI ne kuch nahi likha. Dobara koshish karo.');
  }
  return cleanReply(out, cutOf(out, finish), story, chat, name);
}

/// AI se jawab lo. Network ki dikkat par kai baar apne aap dobara koshish. Adhoora jawab apne aap poora.
export async function generateReply(
  story: Story,
  chat: Chat,
  ctx: ReplyCtx,
  opts: ReplyOpts = {},
): Promise<ReplyResult> {
  const maxTry = opts.maxTry || MAX_TRY;
  const sleep = opts.sleep || ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const wholeMs = opts.wholeMs || NET_WHOLE_MS;
  const headMs = opts.headMs || NET_HEAD_MS;
  let lastErr: any = null;
  let anyCharged = false;
  let cutTries = 0;
  for (let attempt = 0; attempt < maxTry; attempt++) {
    try {
      const first = await requestOnce(story, chat, ctx, wholeMs, headMs);
      const p = parseSse(first.raw);
      if (!p.out.trim()) {
        const why = geminiWhy({ block: p.block, finish: p.finish });
        if (why) throw new AiError(why + ' Dobara koshish karo ya message thoda badal ke bhejo.');
        throw new AiError('AI ne kuch nahi likha. Dobara koshish karo.');
      }
      let out = p.out;
      let cut = cutOf(out, p.finish);
      if (first.charged) anyCharged = true;

      // 1) Jawab adhoora ho to AI se bacha hua hissa likhwao (4 baar tak)
      for (let i = 0; i < MAX_CONT && out.trim() && cut; i++) {
        const tl = out.replace(/\s+$/, '').slice(-90);
        let r: ContRes | null = null;
        try {
          r = await continueOnce(story, chat, ctx, out, contNote(tl), CONT_MS);
        } catch (e) {
          r = null;
        }
        if (!r) break;
        if (r.charged) anyCharged = true;
        if (/^\s*<END>/i.test(r.more)) {
          cut = '';
          break;
        }
        if (!r.more.trim()) break;
        const j = joinCont(out, r.more);
        if (j === null) continue;
        out = j;
        cut = r.finish ? (r.finish === 'STOP' ? '' : r.finish) : looksCut(r.more) ? 'CONNECTION' : '';
      }

      // Phir bhi adhoora hai: adhoora dikhane se behtar hai ki poora naya jawab dobara mangwao
      if (cut && cutTries < MAX_RECUT) {
        cutTries++;
        const e: any = new AiError('Jawab adhoora aaya');
        e.isNet = true;
        throw e;
      }

      // 2) Jawab saaf karo
      let text = cleanReply(out, cut, story, chat, ctx.name);

      // 3) Sirf narration aaye (bole hue shabd na hon) to dialogue bhi likhwao
      if (FIX_NARR_ONLY && story.narr !== false) {
        for (let k = 0; k < MAX_NARR_FIX && onlyNarration(text); k++) {
          let r: ContRes | null = null;
          try {
            r = await continueOnce(story, chat, ctx, text, DIALOGUE_NOTE, CONT_MS);
          } catch (e) {
            r = null;
          }
          if (!r) break;
          if (r.charged) anyCharged = true;
          const m = r.more.replace(/^\s*<END>\s*/i, '').trim();
          if (!m) break;
          const nc = r.finish ? (r.finish === 'STOP' ? '' : r.finish) : looksCut(m) ? 'CONNECTION' : '';
          try {
            text = cleanReply(text + '\n\n' + m, nc, story, chat, ctx.name);
            cut = nc;
          } catch (e) {
            break;
          }
        }
      }
      return { text, charged: anyCharged, cut };
    } catch (e: any) {
      lastErr = e;
      const again = isTransient(e) && attempt < maxTry - 1 && !(e.timeout && attempt >= 1);
      if (!again) break;
      if (opts.onRetry) opts.onRetry(attempt + 1);
      await sleep(BACKOFF[attempt] || 8000);
    }
  }
  if (lastErr && lastErr.isNet) {
    throw new AiError('AI se connect nahi ho paya. Internet check karo aur dobara koshish karo.');
  }
  throw lastErr || new AiError('Kuch galat ho gaya. Dobara koshish karo.');
}
