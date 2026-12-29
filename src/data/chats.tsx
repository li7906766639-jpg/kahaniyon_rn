import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Story } from '../types';

/// Ek message. r: 'u' = user, 'a' = AI.
/// img = us message ki scene-photo ka naam (photo phone me alag save hoti hai).
export type Msg = {
  id: string;
  r: 'a' | 'u';
  t: string;
  ts: number;
  h?: boolean;
  img?: string;
  /// Us photo ke liye photo-service ko jo English prompt gaya tha (galti dhundhne ke kaam aata hai)
  imgPrompt?: string;
};
export type Chat = { messages: Msg[]; updated: number };
export type ChatMap = Record<string, Chat>;

export const MSG_MAX = 400;

/// "Kahani aage badhao" par AI ko jo chhupa message jata hai (index.html ka NEXT_MSG).
export const NEXT_MSG =
  '[Kahani ko aage badhao. Apni taraf se koi naya mod, khulasa ya khatra laao.]';
export const COIN_COST = 10;

const KEY = 'kc.chats.v1';

/// Phone (ya browser) me save ki hui chats padho.
export async function loadChats(): Promise<ChatMap> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return {};
    const j = JSON.parse(raw);
    return j && typeof j === 'object' ? (j as ChatMap) : {};
  } catch (e) {
    return {};
  }
}

export async function saveChats(c: ChatMap): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(c));
  } catch (e) {
    // save na ho paye to app chalti rahe
  }
}

export const rid = (): string =>
  'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/// Chat ka aakhri asli message.
export const lastMsgOf = (c: Chat): Msg | undefined =>
  [...c.messages].reverse().find((m) => !!m.t && !m.h);

/// Jin kahaniyon me chat shuru ho chuki hai (sabse nayi pehle) — Home ke "Chat jaari rakho" ke liye.
export function continueList(stories: Story[], chats: ChatMap): Story[] {
  return stories
    .filter((s) => chats[s.id] && chats[s.id].messages.length > 0)
    .sort((a, b) => (chats[b.id].updated || 0) - (chats[a.id].updated || 0));
}

/// Chats list ke liye: jis chat me sabse aakhri baat hui, wo sabse UPAR (sabse nayi pehle).
export function chatRows(stories: Story[], chats: ChatMap, q: string): Story[] {
  const t = q.trim().toLowerCase();
  return continueList(stories, chats)
    .filter((s) => {
      if (!t) return true;
      const last = lastMsgOf(chats[s.id]);
      return (s.title + ' ' + (last ? last.t : '')).toLowerCase().includes(t);
    })
    .sort((a, b) => (chats[b.id].updated || 0) - (chats[a.id].updated || 0));
}

export function fmtChatDate(ts: number, now: Date = new Date()): string {
  const d = new Date(ts);
  if (d.toDateString() === now.toDateString()) return 'Today';
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.getMonth() + 1 + '/' + d.getDate() + '/' + d.getFullYear();
}

export function previewOf(c: Chat): string {
  const last = lastMsgOf(c);
  if (!last) return '';
  return (
    (last.r === 'u' ? 'Tum: ' : '') +
    last.t.replace(/\*/g, '').replace(/\s+/g, ' ').trim().slice(0, 120)
  );
}

/// Naya user message jodo (chat na ho to bana do). Purani chats ko chhedta nahi.
export function addUserMessage(
  chats: ChatMap,
  storyId: string,
  text: string,
  now: number = Date.now(),
): ChatMap {
  const t = text.trim().slice(0, MSG_MAX);
  if (!t) return chats;
  const c = chats[storyId] || { messages: [], updated: 0 };
  const msg: Msg = { id: rid(), r: 'u', t, ts: now };
  return { ...chats, [storyId]: { messages: [...c.messages, msg], updated: now } };
}

/// Chhupa hua user message (screen par nahi dikhta, par AI ko jata hai) — "Kahani aage badhao" ke liye.
export function addHiddenMessage(
  chats: ChatMap,
  storyId: string,
  text: string,
  now: number = Date.now(),
): ChatMap {
  const c = chats[storyId] || { messages: [], updated: 0 };
  const msg: Msg = { id: rid(), r: 'u', t: text, ts: now, h: true };
  return { ...chats, [storyId]: { messages: [...c.messages, msg], updated: now } };
}

/// AI ka jawab jodo.
export function addAiMessage(
  chats: ChatMap,
  storyId: string,
  text: string,
  now: number = Date.now(),
): ChatMap {
  const t = text.trim();
  if (!t) return chats;
  const c = chats[storyId] || { messages: [], updated: 0 };
  const msg: Msg = { id: rid(), r: 'a', t, ts: now };
  return { ...chats, [storyId]: { messages: [...c.messages, msg], updated: now } };
}

/// Kahani shuru se (Replay): chat khali, baaki chats waisi hi.
export function resetChat(chats: ChatMap, storyId: string, now: number = Date.now()): ChatMap {
  return { ...chats, [storyId]: { messages: [], updated: now } };
}

/// Chat hamesha ke liye hatao (Delete Chat).
export function removeChat(chats: ChatMap, storyId: string): ChatMap {
  const next: ChatMap = {};
  Object.keys(chats).forEach((k) => {
    if (k !== storyId) next[k] = chats[k];
  });
  return next;
}

/// "Dobara banao": is message se leke aage ka sab hatao (index.html ka regenFrom).
export function cutFrom(
  chats: ChatMap,
  storyId: string,
  mid: string,
  now: number = Date.now(),
): ChatMap {
  const c = chats[storyId];
  if (!c) return chats;
  const idx = c.messages.findIndex((m) => m.id === mid);
  if (idx < 0) return chats;
  return { ...chats, [storyId]: { messages: c.messages.slice(0, idx), updated: now } };
}

/// "Kahani aage badhao" (message ke neeche): is message ke baad ka sab hatao, ye message rakho (index.html ka contFrom).
export function cutAfter(
  chats: ChatMap,
  storyId: string,
  mid: string,
  now: number = Date.now(),
): ChatMap {
  const c = chats[storyId];
  if (!c) return chats;
  const idx = c.messages.findIndex((m) => m.id === mid);
  if (idx < 0) return chats;
  return { ...chats, [storyId]: { messages: c.messages.slice(0, idx + 1), updated: now } };
}

/// Message ke saath scene ki photo ka naam jodo.
export function setMsgImg(
  chats: ChatMap,
  storyId: string,
  mid: string,
  img: string,
  prompt: string = '',
): ChatMap {
  const c = chats[storyId];
  if (!c) return chats;
  return {
    ...chats,
    [storyId]: { ...c, messages: c.messages.map((m) => (m.id === mid ? { ...m, img, imgPrompt: prompt } : m)) },
  };
}

/// Is chat ki saari photos ke naam.
export function imgKeysOf(c: Chat | undefined): string[] {
  if (!c) return [];
  return c.messages.map((m) => m.img || '').filter(Boolean);
}

/// cutFrom / cutAfter jin messages ko hatayenge unki photos ke naam. keepSelf = true to ye message rehta hai.
export function imgKeysCut(
  chats: ChatMap,
  storyId: string,
  mid: string,
  keepSelf: boolean,
): string[] {
  const c = chats[storyId];
  if (!c) return [];
  const idx = c.messages.findIndex((m) => m.id === mid);
  if (idx < 0) return [];
  return c.messages
    .slice(keepSelf ? idx + 1 : idx)
    .map((m) => m.img || '')
    .filter(Boolean);
}

/// Narration ke star: har paragraph me star jodi me honi chahiye. Adhoora star band kar do.
export function fixStars(t: string): string {
  const parts = String(t || '').split(/(\n\s*\n)/);
  for (let i = 0; i < parts.length; i += 2) {
    const p = parts[i];
    if ((p.match(/\*/g) || []).length % 2 === 1) {
      const q = p.replace(/\s+$/, '');
      const tail = p.slice(q.length);
      const lead = q.replace(/^\s+/, '');
      if (lead.charAt(0) === '*') parts[i] = q + '*' + tail;
      else if (q.charAt(q.length - 1) === '*') parts[i] = '*' + q + tail;
      else parts[i] = q + '*' + tail;
    }
  }
  return parts.join('');
}

export type Seg = { text: string; em: boolean };

/// index.html ke fmt() jaisa: *...* ke beech ka hissa narration (italic) banta hai.
/// Adhoora star apne aap band ho jata hai.
export function fmtSegments(raw: string): Seg[] {
  const src = String(raw || '').trim().replace(/\*{2,}/g, '*');
  const parts = src.split(/(\n\s*\n)/);
  const out: Seg[] = [];
  parts.forEach((p0, i) => {
    let p = p0;
    if (i % 2 === 1 || p.indexOf('*') < 0) {
      if (p) out.push({ text: p, em: false });
      return;
    }
    if ((p.match(/\*/g) || []).length % 2 === 1) {
      if (p.endsWith('*')) {
        p = p.startsWith('*') ? p.slice(0, -1).replace(/\s+$/, '') : '*' + p;
      } else {
        p += '*';
      }
    }
    const re = /\*([^*]+)\*/g;
    let last = 0;
    let m: RegExpExecArray | null = re.exec(p);
    while (m !== null) {
      if (m.index > last) out.push({ text: p.slice(last, m.index), em: false });
      out.push({ text: m[1], em: true });
      last = m.index + m[0].length;
      m = re.exec(p);
    }
    if (last < p.length) out.push({ text: p.slice(last), em: false });
  });
  return out;
}
