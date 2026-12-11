import type { AppInfo } from './appInfo';

/// WhatsApp ka link banao (number ya link dono chalte hain). Khaali ya galat ho to ''.
export function waLink(v: string | undefined | null): string {
  const s = String(v || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^(www\.)?(wa\.me|chat\.whatsapp\.com|whatsapp\.com|api\.whatsapp\.com)\//i.test(s)) return 'https://' + s;
  const d = s.replace(/\D/g, '');
  return d ? 'https://wa.me/' + d : '';
}

export type LegalKey = 'tos' | 'privacy' | 'refund';

/// Policy ka naam aur Hindi/English text.
export function legalOf(info: AppInfo, k: LegalKey): { title: string; hi: string; en: string } {
  if (k === 'tos') return { title: 'Terms of Service', hi: info.terms, en: info.termsEn };
  if (k === 'privacy') return { title: 'Privacy Policy', hi: info.privacy, en: info.privacyEn };
  return { title: 'Refund Policy', hi: info.refund, en: info.refundEn };
}
