import type { Chat } from '../data/chats';
import type { Story } from '../types';
import { AI_CONFIG } from './aiConfig';
import { GEMINI_SAFETY, geminiWhy } from './ported';
import { PHOTO_REF_GUARD, sceneSystemText, sceneUserText } from './photoRules';
import { apiError } from './reply';

/* Scene ki photo (creator.html ke genPhoto jaisa):
   1) AI kahani, character aur pichhle messages dekhkar scene ka English prompt banata hai
   2) wo prompt tumhare Worker ko jata hai (character ki face-reference photo ke saath)
   3) Worker se photo wapas aati hai
   Rules ka text photoRules.ts me hai. */

export type PhotoCfg = {
  prov: string;
  url: string;
  key: string;
  model: string;
  sys: string;
  master: string;
  yes: string;
  no: string;
  coins: number;
};

export type PhotoCtx = {
  name: string;
  getToken: () => Promise<string | null>;
};

const IMG_W = 768;
const IMG_H = 1024;

const DEF_MODEL: Record<string, string> = {
  cloudflare: '@cf/black-forest-labs/flux-2-klein-4b',
  gemini: 'gemini-2.5-flash-image',
  openai: 'gpt-image-1',
  fal: 'fal-ai/flux-pro/kontext',
  pollinations: 'flux',
};

const s = (v: any): string => (typeof v === 'string' ? v : '');

/// Creator ne app settings me jo photo ki setting bheji hai (info.photo). Na ho (ya https URL na ho) to null = camera nahi dikhega.
export function getPhotoCfg(info: Record<string, any> | null | undefined): PhotoCfg | null {
  const p = info && info.photo;
  if (!p || typeof p !== 'object') return null;
  const url = s(p.url).trim();
  if (!/^https:\/\//i.test(url)) return null;
  const raw = p.coins == null || String(p.coins).trim() === '' ? 20 : Math.max(0, parseInt(String(p.coins), 10) || 0);
  return {
    prov: s(p.prov) || 'cloudflare',
    url,
    key: s(p.key).trim(),
    model: s(p.model).trim(),
    sys: s(p.sys),
    master: s(p.master),
    yes: s(p.yes),
    no: s(p.no),
    coins: raw,
  };
}

/* ---------- chhote helpers ---------- */

async function timedFetch(url: string, opts: any, ms: number): Promise<Response> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ac.signal });
  } catch (e: any) {
    throw e && e.name === 'AbortError'
      ? new Error('Service ne bahut der tak jawab nahi diya')
      : new Error('Network ya CORS dikkat, service tak request nahi pahunchi');
  } finally {
    clearTimeout(t);
  }
}

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(new Error('Photo padhi nahi ja saki'));
    r.readAsDataURL(b);
  });
}

function b64ToDataUrl(b64: string, mime?: string): string {
  const clean = String(b64 || '').replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  const m =
    mime ||
    (clean.indexOf('/9j/') === 0 ? 'image/jpeg' : clean.indexOf('UklGR') === 0 ? 'image/webp' : 'image/png');
  return 'data:' + m + ';base64,' + clean;
}

async function imgOk(res: Response): Promise<Response> {
  if (res.ok) return res;
  let t = '';
  try {
    t = await res.text();
  } catch (e) {
    // kuch nahi
  }
  try {
    const j = JSON.parse(t);
    const m = j && (typeof j.error === 'string' ? j.error : (j.error && j.error.message) || j.message || j.detail);
    if (m) t = String(m);
  } catch (e) {
    // text hi rehne do
  }
  t = t.replace(/\s+/g, ' ').slice(0, 160);
  const hint =
    res.status === 401 || res.status === 403
      ? ' (key galat ya permission nahi)'
      : res.status === 429
        ? ' (limit khatam ya bahut jaldi-jaldi, thodi der baad koshish karo)'
        : '';
  throw new Error('API ' + res.status + hint + (t ? ': ' + t : ''));
}

async function imgFromJson(j: any): Promise<string> {
  if (j && j.error) {
    throw new Error(typeof j.error === 'string' ? j.error : j.error.message || 'Service ne error diya');
  }
  const d0 = j && j.data && j.data[0];
  const u0 = j && j.images && j.images[0];
  const r0 = j && j.result;
  const b64 =
    (j && (j.image || j.b64_json || j.b64 || j.base64)) || (d0 && d0.b64_json) || (r0 && r0.image) || '';
  if (typeof b64 === 'string' && b64.length > 200) return b64ToDataUrl(b64);
  const url = (j && j.url) || (d0 && d0.url) || (u0 && (typeof u0 === 'string' ? u0 : u0.url)) || '';
  if (url) {
    const r = await imgOk(await timedFetch(url, {}, 60000));
    return blobToDataUrl(await r.blob());
  }
  throw new Error('Service ne photo nahi di');
}

async function imgParse(prov: string, res: Response): Promise<string> {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.indexOf('image/') === 0) return blobToDataUrl(await res.blob());
  const j = await res.json();
  if (prov === 'gemini') {
    const cd = j.candidates && j.candidates[0];
    const ps = (cd && cd.content && cd.content.parts) || [];
    const im = ps.find((x: any) => x.inlineData || x.inline_data);
    if (im) {
      const o = im.inlineData || im.inline_data;
      return b64ToDataUrl(o.data, o.mimeType || o.mime_type);
    }
    const why = (j.promptFeedback && j.promptFeedback.blockReason) || (cd && cd.finishReason) || '';
    const txt = ps.map((x: any) => x.text || '').join(' ').trim().slice(0, 120);
    throw new Error('Gemini ne photo nahi di' + (why ? ' (' + why + ')' : '') + (txt ? ': ' + txt : ''));
  }
  return imgFromJson(j);
}

/* ---------- face reference photo ---------- */

type Ref = { data: string; url: string } | null;

/// Character ki face-reference photo: pehle faceRef, phir avatar, phir kahani ki pehli photo.
async function prepRef(story: Story): Promise<Ref> {
  const st: any = story;
  const src = String((st && (st.faceRef || st.avatar || (st.images && st.images[0]))) || '');
  if (!src) return null;
  if (src.indexOf('data:') === 0) return src.length <= 1500000 ? { data: src, url: '' } : null;
  if (/^https?:/i.test(src)) {
    try {
      const r = await timedFetch(src, {}, 20000);
      if (r.ok) {
        const d = await blobToDataUrl(await r.blob());
        if (d.length <= 1200000) return { data: d, url: src };
      }
    } catch (e) {
      // sirf link bhejenge
    }
    return { data: '', url: src };
  }
  return null;
}

/* ---------- scene ka prompt (AI se) ---------- */

const cleanTxt = (t: any, n: number, name: string): string =>
  String(t || '')
    .replace(/\{user\}/g, name || 'Tum')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);

function splitNarr(t: string, name: string): { narr: string; said: string } {
  const narr: string[] = [];
  const said: string[] = [];
  String(t || '')
    .replace(/\{user\}/g, name || 'Tum')
    .split(/(\*[^*]+\*)/)
    .forEach((p) => {
      if (/^\*[^*]+\*$/.test(p)) narr.push(p.slice(1, -1).trim());
      else if (p.trim()) said.push(p.trim());
    });
  return { narr: narr.join(' '), said: said.join(' ') };
}

async function oneShot(system: string, user: string, ctx: PhotoCtx): Promise<string> {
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
  const res = await timedFetch(
    url,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: user }] }],
        systemInstruction: { parts: [{ text: system }] },
        generationConfig: { temperature: 1.1, maxOutputTokens: 800 },
        safetySettings: GEMINI_SAFETY,
      }),
    },
    60000,
  );
  if (!res.ok) {
    let msg = '';
    try {
      const j = await res.json();
      msg = (j && j.error && j.error.message) || '';
    } catch (e) {
      // kuch nahi
    }
    throw apiError(res.status, msg);
  }
  const j = await res.json();
  const cd = j.candidates && j.candidates[0];
  const txt =
    (cd &&
      cd.content &&
      cd.content.parts &&
      cd.content.parts
        .filter((x: any) => !x.thought)
        .map((x: any) => x.text || '')
        .join('')) ||
    '';
  if (!txt.trim()) {
    const why = geminiWhy({
      block: (j.promptFeedback && j.promptFeedback.blockReason) || '',
      finish: (cd && cd.finishReason) || '',
    });
    if (why) throw new Error(why);
  }
  return txt;
}

async function scenePrompt(
  story: Story,
  chat: Chat,
  mid: string,
  hasRef: boolean,
  cfg: PhotoCfg,
  ctx: PhotoCtx,
): Promise<string> {
  const st: any = story;
  const name = ctx.name || 'Tum';
  const msgs = chat.messages.filter((x) => x.t && !x.h);
  const idx = msgs.findIndex((x) => x.id === mid);
  const m = idx >= 0 ? msgs[idx] : null;
  if (!m) throw new Error('Message nahi mila');
  const recent = msgs.slice(Math.max(0, idx - 5), idx);
  const lines = recent
    .map((x) => (x.r === 'u' ? 'KHILADI: ' : 'CHARACTER: ') + cleanTxt(x.t, 500, name))
    .join('\n');
  const system = sceneSystemText({
    sys: cfg.sys,
    master: cfg.master,
    storyRules: s(st.imgRules),
    yes: cfg.yes,
    no: cfg.no,
  });
  const sp = splitNarr(m.t, name);
  const user = sceneUserText({
    title: cleanTxt(st.title, 80, name),
    genre: cleanTxt(st.genre, 40, name),
    premise: cleanTxt(st.premise, 450, name),
    hero: cleanTxt(st.hero, 60, name),
    heroGender: s(st.gender),
    persona: cleanTxt(st.persona, 450, name),
    player: cleanTxt(name, 40, name),
    hasRef,
    earlier: lines,
    narr: cleanTxt(sp.narr || m.t, 1300, name),
    said: cleanTxt(sp.narr ? sp.said : '', 600, name),
  });
  // Scene ka prompt AI se banwao (2 baar koshish). Na bane to saaf galti dikhao,
  // kamzor prompt se photo mat banao (usse reference photo hi thodi badal kar wapas aati hai).
  let out = '';
  let why = '';
  for (let k = 0; k < 2 && !out.trim(); k++) {
    try {
      out = await oneShot(system, user, ctx);
    } catch (e: any) {
      why = (e && e.message) || String(e);
      out = '';
    }
  }
  out = String(out || '')
    .replace(/^["'`\s]+|["'`\s]+$/g, '')
    .replace(/^prompt\s*:\s*/i, '')
    .replace(/\s+/g, ' ')
    .slice(0, 1300);
  // AI ne mana kar diya ho (jaise "I cannot...") to wo photo-service ko mat bhejo, wo bekaar photo banati hai
  if (/^(i\s+(cannot|can't|can not|am\s+(unable|not able)|won't|will not)|i'm\s+(sorry|unable)|sorry\b|i\s+apologi[sz]e|as\s+an\s+ai|unable\s+to\b)/i.test(out)) {
    throw new Error('AI ne is scene ka photo-prompt banane se mana kar diya (shayad scene bahut khula hai). Doosra scene try karo.');
  }
  if (out.length < 20) {
    throw new Error(
      'Scene ka prompt nahi ban paya' + (why ? ' (' + why + ')' : ', AI ne kuch nahi likha') + '. Dobara koshish karo.',
    );
  }
  return out;
}

/* ---------- photo banwana (Worker se) ---------- */

async function imgGenerate(cfg: PhotoCfg, prompt: string, ref: Ref): Promise<string> {
  const refData = ref && ref.data ? ref.data : '';
  const post = (url: string, headers: Record<string, string>, body: any) =>
    timedFetch(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      },
      150000,
    );
  if (cfg.prov === 'custom') {
    const res = await imgOk(
      await post(cfg.url, {}, {
        prompt,
        refs: refData ? [refData] : [],
        width: IMG_W,
        height: IMG_H,
        model: cfg.model,
      }),
    );
    if ((res.headers.get('content-type') || '').toLowerCase().indexOf('image/') === 0) {
      return blobToDataUrl(await res.blob());
    }
    return imgFromJson(await res.json());
  }
  const H: Record<string, string> = {};
  if (cfg.key) H['X-Key'] = cfg.key;
  const body = {
    type: 'image',
    provider: cfg.prov,
    prompt,
    refs: refData ? [refData] : [],
    refUrl: ref && ref.url ? ref.url : '',
    width: IMG_W,
    height: IMG_H,
    model: cfg.model || DEF_MODEL[cfg.prov] || '',
  };
  return imgParse(cfg.prov, await imgOk(await post(cfg.url, H, body)));
}

/// Is message ke scene ki photo banao. Photo data-URL me milti hai.
export async function generateScenePhoto(
  story: Story,
  chat: Chat,
  mid: string,
  ctx: PhotoCtx,
  cfg: PhotoCfg,
): Promise<{ dataUrl: string; hadRef: boolean; prompt: string }> {
  const ref = await prepRef(story);
  const hasRef = !!(ref && (ref.data || ref.url));
  const base = await scenePrompt(story, chat, mid, hasRef, cfg, ctx);
  // Reference photo ho to model ko saaf bolo: naya scene banao, photo copy mat karo
  const prompt = hasRef ? base + PHOTO_REF_GUARD : base;
  const dataUrl = await imgGenerate(cfg, prompt, ref);
  return { dataUrl, hadRef: hasRef, prompt };
}
