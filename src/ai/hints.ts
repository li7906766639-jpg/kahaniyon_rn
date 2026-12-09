import type { Chat } from '../data/chats';
import type { Story } from '../types';
import { AI_CONFIG } from './aiConfig';
import {
  buildHistory,
  GEMINI_SAFETY,
  geminiWhy,
  systemPrompt,
  toGeminiContents,
} from './ported';
import { apiError, ReplyCtx } from './reply';

/* "Suggestions" (bulb): AI se user ke liye 3 chhote reply, index.html ke getHints jaisa.
   Ye ek hi baar me poora jawab mangta hai (streaming nahi) aur coins nahi kaatta. */

export const HINT_PROMPT =
  '[HINT] Ab user ke liye 3 alag chhote reply suggest karo (har ek 12 shabdon se kam, user ki taraf se, dialogue ya *action*). Har suggestion nayi line par, bina number ya prefix ke. Sirf 3 lines.';

/// AI ke jawab se 3 saaf suggestions nikaalo.
export function parseHints(text: string): string[] {
  return String(text || '')
    .split('\n')
    .map((x) =>
      x
        .replace(/^\s*(?:[-•\d.)]+\s*)/, '')
        .replace(/^["“]|["”]$/g, '')
        .trim(),
    )
    .filter(Boolean)
    .slice(0, 3);
}

export async function generateHints(
  story: Story,
  chat: Chat,
  ctx: ReplyCtx,
  wholeMs = 60000,
): Promise<string[]> {
  const c: any = chat;
  const system = systemPrompt(story, c, { name: ctx.name, info: ctx.info });
  const history = buildHistory(story, c, null, { name: ctx.name });
  const messages = [...history, { role: 'user', content: HINT_PROMPT }];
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
  const timer = setTimeout(() => ac.abort(), wholeMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      signal: ac.signal,
      body: JSON.stringify({
        contents: toGeminiContents(messages),
        systemInstruction: { parts: [{ text: system }] },
        generationConfig: { temperature: 1.1, maxOutputTokens: 1024 },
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
    const j = await res.json();
    const cd = j && j.candidates && j.candidates[0];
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
        block: j && j.promptFeedback && j.promptFeedback.blockReason,
        finish: cd && cd.finishReason,
      });
      throw new Error(why || 'Suggestions nahi aa paye. Dobara koshish karo.');
    }
    const items = parseHints(txt);
    if (!items.length) throw new Error('Suggestions nahi aa paye. Dobara koshish karo.');
    return items;
  } catch (e: any) {
    if (e instanceof TypeError || (e && e.name === 'AbortError')) {
      throw new Error('Suggestions nahi aa paye. Internet check karo.');
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
