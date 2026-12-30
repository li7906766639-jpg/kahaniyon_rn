import AsyncStorage from '@react-native-async-storage/async-storage';

import { CONFIG } from '../config';
import type { Story } from '../types';
import { BASE_STORIES } from './baseStories';
import type { Gender } from './profile';

/// Creator (content.json / connect/boys.json) se aane wala badlav.
export type Content = {
  edits: Record<string, Partial<Story>>;
  custom: Story[];
  /// Creator ne jin characters ko delete kiya hai unki id. Ye app mein nahi dikhenge.
  deleted?: string[];
};

export const EMPTY_CONTENT: Content = { edits: {}, custom: [] };

export const BLANK = {
  price: 0,
  images: [] as string[],
  avatar: '',
  openImage: '',
  about: '',
  opening: '',
  persona: '',
  premise: '',
  sub: '',
  genre: 'Roleplay',
  note: '',
  rules: '',
  gender: '',
  createdAt: 0,
};

/// Apni website se koi bhi content file laata hai (jaise content.json ya connect/boys.json).
/// Net na chale ya file na mile to null (taaki purana saved content na mite).
export async function loadContent(file: string = 'content.json'): Promise<Content | null> {
  try {
    const url = CONFIG.siteUrl + file + '?t=' + Date.now();
    const r = await fetch(url);
    if (!r.ok) return null;
    const j = await r.json();
    if (!j || typeof j !== 'object') return null;
    return { edits: j.edits || {}, custom: j.custom || [], deleted: j.deleted || [] };
  } catch (e) {
    return null;
  }
}

/// Ladkon ke characters: connect/boys.json (sirf ladki users ko dikhenge)
export const loadBoysContent = (): Promise<Content | null> => loadContent('connect/boys.json');

const BKEY = 'kc.boys.v1';

/// Ladkon ka pichhla content phone se turant padho (app khulte hi dikh jaye).
export async function loadCachedBoys(): Promise<Content | null> {
  try {
    const raw = await AsyncStorage.getItem(BKEY);
    if (!raw) return null;
    const j = JSON.parse(raw);
    if (!j || typeof j !== 'object') return null;
    return { edits: {}, custom: j.custom || [], deleted: j.deleted || [] };
  } catch (e) {
    return null;
  }
}

/// Naya ladka content phone me save karo.
export async function cacheBoys(c: Content): Promise<void> {
  try {
    await AsyncStorage.setItem(BKEY, JSON.stringify({ custom: c.custom || [], deleted: c.deleted || [] }));
  } catch (e) {
    // jagah kam ho to ignore
  }
}

const CKEY = 'kc.content.v1';

/// Pichhli baar ka content phone se turant padho (app kholte hi kahaniyan dikh jayein).
export async function loadCachedContent(): Promise<Content | null> {
  try {
    const raw = await AsyncStorage.getItem(CKEY);
    if (!raw) return null;
    const j = JSON.parse(raw);
    if (!j || typeof j !== 'object') return null;
    return { edits: j.edits || {}, custom: j.custom || [], deleted: j.deleted || [] };
  } catch (e) {
    return null;
  }
}

/// Naya content phone me save karo. Bahut bada ho (base64 photos) to save nahi hota, app phir bhi chalti hai.
export async function cacheContent(c: Content): Promise<void> {
  try {
    await AsyncStorage.setItem(CKEY, JSON.stringify(c));
  } catch (e) {
    // jagah kam ho to ignore
  }
}

/// Ladkiyon ki kahaniyan: app ki base kahaniyan + content.json ke badlav + content.json ki nayi kahaniyan.
function girlsList(content: Content): Story[] {
  const del = content.deleted || [];
  const out: Story[] = BASE_STORIES.filter((b) => !del.includes(b.id)).map(
    (b) => ({ ...b, ...(content.edits[b.id] || {}) }) as Story,
  );
  return out.concat(customList(content.custom, del));
}

/// Nayi kahaniyan (custom list) ko BLANK defaults ke saath, id se unique karke.
function customList(list: Story[] | undefined, del: string[] = []): Story[] {
  const map = new Map<string, Story>();
  (list || []).filter((s) => !del.includes(s.id)).forEach((s) => {
    map.set(s.id, { ...BLANK, ...s } as Story);
  });
  return Array.from(map.values());
}

/// Home par kaunsi kahaniyan dikhengi:
/// - Ladki user: agar connect/boys.json mein characters hain to sirf wahi (ladkon ke characters).
///   Khaali ho to content.json wali (ladkiyon ki) kahaniyan.
/// - Ladka user: hamesha content.json wali (ladkiyon ki) kahaniyan.
export function mergeStories(
  content: Content,
  boys: Content | null = null,
  gender: Gender | '' = '',
): Story[] {
  const del = [...(content.deleted || []), ...((boys && boys.deleted) || [])];
  if (gender === 'female' && boys && (boys.custom || []).length > 0) {
    return customList(boys.custom, del);
  }
  return girlsList(content);
}

export type Genre = { id: string; label: string; alias: string[] };

export const GENRES: Genre[] = [
  { id: 'fantasy', label: 'Fantasy', alias: ['fantasy', 'fentasy', 'fantsy', 'magic', 'jadu', 'jaadu'] },
  { id: 'romance', label: 'Romance', alias: ['romance', 'romantic', 'romans', 'pyaar', 'pyar', 'piyar', 'mohabbat', 'mohabat', 'ishq', 'love', 'prem'] },
  { id: 'horror', label: 'Horror', alias: ['horror', 'horrar', 'horor', 'bhoot', 'bhoothiya', 'bhootiya', 'darawna', 'scary', 'haunted', 'ghost', 'pishach', 'haweli', 'haveli'] },
  { id: 'crime', label: 'Crime', alias: ['crime', 'suspense', 'thriller', 'detective', 'mystery', 'police', 'murder', 'khoon', 'jasoos', 'mafia'] },
];

export const inGenre = (s: Story, g: Genre): boolean => {
  const hay = [s.genre, s.title, s.sub].join(' ').toLowerCase();
  return g.alias.some((a) => hay.includes(a));
};

export const TABS: { key: string; label: string }[] = [
  { key: 'foryou', label: 'For you' },
  { key: 'new', label: 'New' },
  { key: 'top', label: 'Top 10' },
  { key: 'story', label: 'Story' },
  ...GENRES.map((g) => ({ key: 'g_' + g.id, label: g.label })),
];

export type PopMap = Record<string, number>;

export const sortNew = (L: Story[]): Story[] =>
  [...L].sort(
    (a, b) =>
      (b.createdAt || 0) - (a.createdAt || 0) ||
      (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0),
  );

export const sortPop = (L: Story[], pop: PopMap): Story[] =>
  [...L].sort(
    (a, b) =>
      (pop[b.id] || 0) - (pop[a.id] || 0) ||
      (a.rank || 999) - (b.rank || 999),
  );

export function fmtN(n: number): string {
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(n);
}

/// Search: naam, genre, sub-title ya character ke naam me dhundta hai (index.html jaisa).
export function searchStories(list: Story[], q: string): Story[] {
  const t = q.trim().toLowerCase();
  return list.filter(
    (s) =>
      !t ||
      (s.title + ' ' + s.genre + ' ' + s.sub + ' ' + s.hero)
        .toLowerCase()
        .includes(t),
  );
}
