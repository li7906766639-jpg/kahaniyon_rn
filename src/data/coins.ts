import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AppInfo } from './appInfo';

/* Coins ki kharidari: packs, UPI link, UTR, purchase history ke helper (index.html jaisa). */

export type Pack = { id: string; coins: number; price: number };

export const COIN_PACKS: Pack[] = [
  { id: 'p29', coins: 800, price: 29 },
  { id: 'p79', coins: 1452, price: 79 },
  { id: 'p119', coins: 2192, price: 119 },
  { id: 'p199', coins: 3630, price: 199 },
  { id: 'p249', coins: 4750, price: 249 },
];
export const DEFAULT_PACK = 'p79';

/// Indian tareeke se ginti likho: 1452 -> "1,452", 996664 -> "9,96,664"
export function fmtC(n: number | string): string {
  const v = Math.round(Number(n) || 0);
  const neg = v < 0;
  const s = String(Math.abs(v));
  if (s.length <= 3) return (neg ? '-' : '') + s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return (neg ? '-' : '') + rest + ',' + last3;
}

export type PayRec = {
  utr: string;
  coins: number;
  price: number;
  packId: string;
  status: string;
  createdAt: number;
  from?: string;
  story?: string;
  storyId?: string;
};

export const PAY_STATUS: Record<string, [string, string]> = {
  pending: ['Check ho raha hai', '#e9b02a'],
  paid: ['Coins mil gaye', '#35c46a'],
  rejected: ['Reject hua', '#e5534d'],
};

export const cleanUtr = (s: string): string =>
  String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const utrOk = (u: string): boolean => u.length >= 8 && u.length <= 30;

/// UPI app kholne ka link.
export function upiLink(info: Pick<AppInfo, 'upiId' | 'upiName'>, p: Pack): string {
  const upi = String(info.upiId || '').trim();
  return (
    'upi://pay?pa=' +
    encodeURIComponent(upi) +
    '&pn=' +
    encodeURIComponent(info.upiName || 'Kahaniyon') +
    '&am=' +
    p.price +
    '.00&cu=INR&tn=' +
    encodeURIComponent('Coins ' + p.coins)
  );
}

const payKey = (uid: string) => 'kc.pay.' + (uid || 'guest');

export async function loadPays(uid: string): Promise<PayRec[]> {
  try {
    const raw = await AsyncStorage.getItem(payKey(uid));
    const j = raw ? JSON.parse(raw) : [];
    return Array.isArray(j) ? j : [];
  } catch (e) {
    return [];
  }
}

export async function savePays(uid: string, rows: PayRec[]): Promise<void> {
  try {
    await AsyncStorage.setItem(payKey(uid), JSON.stringify(rows.slice(0, 300)));
  } catch (e) {
    // ignore
  }
}

/// Phone me saved aur Firebase wali payments milao (UTR se), nayi pehle.
export function mergePays(local: any[], remote: any[]): PayRec[] {
  const map: Record<string, any> = {};
  (local || []).forEach((r) => {
    if (r && r.utr) map[r.utr] = r;
  });
  (remote || []).forEach((r) => {
    if (r && r.utr) map[r.utr] = r;
  });
  return Object.keys(map)
    .map((k) => map[k] as PayRec)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

/// Kharidari kahan se hui: story ka naam ya 'Home screen'. Purani me khaali.
export const phSrc = (r: Partial<PayRec>): string =>
  r.from === 'story' && r.story ? String(r.story) : r.from === 'home' ? 'Home screen' : '';

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MF = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function phWhen2(ts: number): string {
  const n = Number(ts) || 0;
  const d = new Date(n);
  if (!(n > 0) || isNaN(d.getTime())) return '-';
  const h = d.getHours();
  const p2 = (x: number) => String(x).padStart(2, '0');
  return (
    WD[d.getDay()] + ', ' + p2(d.getDate()) + ' ' + MN[d.getMonth()] + ' ' + d.getFullYear() +
    ' \u00B7 ' + (h % 12 || 12) + ':' + p2(d.getMinutes()) + ' ' + (h >= 12 ? 'PM' : 'AM')
  );
}

export function phSummary(rows: PayRec[]): { coins: number; rs: number; count: number } {
  const paid = rows.filter((r) => r.status === 'paid');
  return {
    coins: paid.reduce((a, r) => a + (Number(r.coins) || 0), 0),
    rs: paid.reduce((a, r) => a + (Number(r.price) || 0), 0),
    count: paid.length,
  };
}

export type MonthGroup = { key: string; label: string; paidSum: number; rows: PayRec[] };

/// Mahine ke hisaab se group (nayi pehle). Date na ho to "Date nahi mili".
export function groupByMonth(rows: PayRec[]): MonthGroup[] {
  const out: MonthGroup[] = [];
  rows
    .slice()
    .sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0))
    .forEach((r) => {
      const n = Number(r.createdAt) || 0;
      const d = new Date(n);
      const ok = n > 0 && !isNaN(d.getTime());
      const key = ok ? d.getFullYear() + '-' + d.getMonth() : 'x';
      let g = out[out.length - 1];
      if (!g || g.key !== key) {
        g = { key, label: ok ? MF[d.getMonth()] + ' ' + d.getFullYear() : 'Date nahi mili', paidSum: 0, rows: [] };
        out.push(g);
      }
      g.rows.push(r);
      if (r.status === 'paid') g.paidSum += Number(r.price) || 0;
    });
  return out;
}

/// Filter ke options: 'All' + jitni alag jagah se kharida.
export function phSources(rows: PayRec[]): string[] {
  const srcs: string[] = [];
  rows.forEach((r) => {
    const x = phSrc(r);
    if (x && srcs.indexOf(x) < 0) srcs.push(x);
  });
  return srcs;
}
