import { Platform, Share } from 'react-native';

/// Kahani share karo. 'shared' / 'copied' (link copy hua) / 'cancelled' / 'failed'.
export async function shareText(
  text: string,
  url: string,
): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const w: any = globalThis;
  try {
    if (Platform.OS === 'web') {
      const nav = w.navigator;
      if (nav && nav.share) {
        await nav.share({ title: 'Kahaniyon Chat Story', text, url });
        return 'shared';
      }
      if (nav && nav.clipboard && nav.clipboard.writeText) {
        await nav.clipboard.writeText(text + ' ' + url);
        return 'copied';
      }
      return 'failed';
    }
    const r: any = await Share.share({ message: text + ' ' + url });
    return r && r.action === 'dismissedAction' ? 'cancelled' : 'shared';
  } catch (e: any) {
    if (e && e.name === 'AbortError') return 'cancelled';
    return 'failed';
  }
}
