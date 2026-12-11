import { FbError, setDocData } from '../fb/rest';
import type { Pack, PayRec } from './coins';
import { cleanUtr, loadPays, savePays, utrOk } from './coins';
import type { Profile } from './profile';

/// Payment ki request Firebase me bhejo (index.html ke paySubmit jaisa).
export async function submitPayment(a: {
  pack: Pack;
  utrRaw: string;
  user: { uid: string; email: string } | null;
  profile: Profile;
  buyFrom: { id: string; title: string } | null;
  token: string | null;
  now?: number;
}): Promise<{ ok: boolean; message: string }> {
  const utr = cleanUtr(a.utrRaw);
  if (!utrOk(utr)) {
    return { ok: false, message: 'UTR / Transaction ID sahi likho (kam se kam 8 akshar ya ank)' };
  }
  if (!a.user || !a.token) return { ok: false, message: 'Pehle login karo' };
  const now = a.now || Date.now();
  const baseRec = {
    uid: a.user.uid,
    email: a.user.email || '',
    name: a.profile.name || '',
    phone: a.profile.phone || '',
    packId: a.pack.id,
    coins: a.pack.coins,
    price: a.pack.price,
    utr,
    status: 'pending',
    createdAt: now,
  };
  let src: Record<string, string> = a.buyFrom
    ? {
        from: 'story',
        storyId: String(a.buyFrom.id).slice(0, 80),
        story: String(a.buyFrom.title || '').slice(0, 80),
      }
    : { from: 'home' };
  try {
    try {
      await setDocData('payments/' + utr, { ...baseRec, ...src }, a.token);
    } catch (e0: any) {
      if (e0 instanceof FbError && e0.code === 'PERMISSION_DENIED') {
        src = {}; // purane rules me extra fields mana ho sakte hain
        await setDocData('payments/' + utr, baseRec, a.token);
      } else {
        throw e0;
      }
    }
  } catch (e: any) {
    if (e instanceof FbError && e.code === 'PERMISSION_DENIED') {
      return { ok: false, message: 'Ye UTR pehle hi use ho chuka hai, ya sahi nahi hai.' };
    }
    return { ok: false, message: 'Request nahi gayi. Internet check karo.' };
  }
  try {
    const rows = (await loadPays(a.user.uid)).filter((r) => r.utr !== utr);
    const rec: PayRec = {
      utr,
      coins: a.pack.coins,
      price: a.pack.price,
      packId: a.pack.id,
      status: 'pending',
      createdAt: now,
      ...src,
    };
    rows.unshift(rec);
    await savePays(a.user.uid, rows);
  } catch (e) {
    // local save na ho to bhi request ja chuki hai
  }
  return { ok: true, message: 'Request bhej di. Paise check hone ke baad coins mil jayenge.' };
}
