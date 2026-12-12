import { Image } from 'expo-image';

import type { Story } from '../types';
import { sortNew } from './stories';

/* Photos pehle se download karke phone me save kar leta hai, taaki user ko kabhi intezaar na karna pade. */

const done = new Set<string>();

const isUrl = (u: any): u is string => typeof u === 'string' && /^https?:\/\//i.test(u);

/// Saari kahaniyon ki photo ke links (nayi kahaniyan pehle, cover photo sabse pehle).
export function imageUrls(stories: Story[]): string[] {
  const out: string[] = [];
  const add = (u: any) => {
    if (isUrl(u) && out.indexOf(u) < 0) out.push(u);
  };
  const list = sortNew(stories);
  list.forEach((s) => {
    add(s.images && s.images[0]);
    add(s.avatar);
  });
  list.forEach((s) => {
    (s.images || []).forEach(add);
    add(s.openImage);
  });
  return out;
}

/// Photos peeche (background) me download karo. Pehle se aayi hui dobara nahi.
export async function prefetchImages(stories: Story[]): Promise<void> {
  const urls = imageUrls(stories).filter((u) => !done.has(u));
  for (let i = 0; i < urls.length; i += 4) {
    const chunk = urls.slice(i, i + 4);
    try {
      await Image.prefetch(chunk, 'memory-disk');
      chunk.forEach((u) => done.add(u));
    } catch (e) {
      // ek photo na aaye to baaki chalti rahein
    }
  }
}
