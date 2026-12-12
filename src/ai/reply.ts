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
   Jawab poora aane tak intezaar hota hai (beech me kata hua jawab nahi dikhta),
   aur network toot jaye to apne aap dobara koshish hoti hai. */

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
};

class AiError extends Error {
  status?: number;
  timeout?: boolean;
}

const NET_WHOLE_MS = 90000;
const NET_HEAD_MS = 25000;
const MAX_TRY = 8;
const BACKOFF = [600, 1200, 2000, 3500, 5000, 7000, 9000];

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

/// SSE se saaf jawab (index.html jaisa: user ke hisse hatao, dohrai baat hatao, narration theek karo).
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
  const cut = !finish ? (looksCut(out) ? 'CONNECTION' : '') : finish === 'STOP' ? '' : finish;
  const full = cut ? trimCut(out) : out;
  const t1 = tidyReply(stripUserParts(full, name), chat as any, null);
  const text = story.narr === false ? dropNarration(t1) : fixStars(t1);
  if (!String(text).trim()) throw new AiError('AI ne kuch nahi likha. Dobara koshish karo.');
  return String(text).trim();
}

/// AI se jawab lo. Network ki dikkat par kai baar apne aap dobara koshish.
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
  for (let attempt = 0; attempt < maxTry; attempt++) {
    try {
      const { raw, charged } = await requestOnce(story, chat, ctx, wholeMs, headMs);
      const text = finalizeReply(raw, story, chat, ctx.name);
      return { text, charged };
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
