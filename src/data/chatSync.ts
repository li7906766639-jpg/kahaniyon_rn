import { FB_CONFIG } from '../fb/fbConfig';
import type { Story } from '../types';
import type { ChatMap } from './chats';

/* RN app ki chats cloud par bhejta hai (chatlogs/<phone>), wahi format jo creator (cheretur.html) padhta hai.
   Har badlav ke baad App.tsx ise thodi der baad bulata hai. */

const FS =
  'https://firestore.googleapis.com/v1/projects/' +
  FB_CONFIG.projectId +
  '/databases/(default)/documents';

/// JS value ko Firestore ki value me badlo (nested object aur list bhi).
function enc(v: any): any {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  if (typeof v === 'object') {
    const fields: Record<string, any> = {};
    Object.keys(v).forEach((k) => {
      if (v[k] !== undefined) fields[k] = enc(v[k]);
    });
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

/// Har kahani ki chat, aakhri 'keep' messages tak (lamba ho to chhota karke).
function buildChats(chats: ChatMap, stories: Story[], keep: number): Record<string, any> {
  const out: Record<string, any> = {};
  stories.forEach((s) => {
    const c = chats[s.id];
    if (!c || !c.messages || !c.messages.length) return;
    const valid = c.messages.filter((m) => !!m.t);
    if (!valid.length) return;
    const list = valid.slice(-keep).map((m) => {
      const x: Record<string, any> = { id: m.id, r: m.r, t: m.t, ts: m.ts };
      if (m.h) x.h = true;
      return x;
    });
    out[s.id] = {
      title: s.title,
      updated: c.updated || 0,
      messages: list,
      dropped: valid.length - list.length,
    };
  });
  return out;
}

export async function uploadChatLog(p: {
  uid: string;
  email: string;
  name: string;
  phone: string;
  chats: ChatMap;
  stories: Story[];
  avatar: string;
  idToken: string;
}): Promise<void> {
  if (!p.phone || p.phone.length < 6 || !p.uid) return;
  // Bahut badi ho to purane messages kaatkar bhejo (creator ki tarah)
  for (const keep of [200, 80, 30]) {
    const chatsOut = buildChats(p.chats, p.stories, keep);
    if (!Object.keys(chatsOut).length) return;
    const data: Record<string, any> = {
      name: p.name,
      phone: p.phone,
      uid: p.uid,
      updatedAt: Date.now(),
      chats: chatsOut,
    };
    if (p.email) data.email = p.email.toLowerCase();
    if (typeof p.avatar === 'string' && p.avatar.indexOf('data:image/') === 0 && p.avatar.length < 100000) {
      data.avatar = p.avatar;
    }
    const fields: Record<string, any> = {};
    Object.keys(data).forEach((k) => {
      fields[k] = enc(data[k]);
    });
    const body = JSON.stringify({ fields });
    if (body.length > 700000) continue;
    const res = await fetch(FS + '/chatlogs/' + encodeURIComponent(p.phone), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + p.idToken },
      body,
    });
    if (!res.ok) throw new Error('chatlogs upload ' + res.status);
    return;
  }
}
