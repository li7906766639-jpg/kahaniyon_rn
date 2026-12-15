import AsyncStorage from '@react-native-async-storage/async-storage';

/* Bani hui scene ki photo phone me save rehti hai (chat me sirf uska naam / key rehta hai). */

const PREFIX = 'kc.gimg.';
// Itni badi photo phone me save nahi hoti (Android ki limit), par abhi dikh jati hai
const MAX_SAVE = 1800000;

const mem: Record<string, string> = {};

export const newImgKey = (): string =>
  'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/// Photo save karo. true = phone me save ho gayi, false = sirf abhi ke liye (app band hone par chali jayegi).
export async function saveImg(key: string, dataUrl: string): Promise<boolean> {
  mem[key] = dataUrl;
  if (dataUrl.length > MAX_SAVE) return false;
  try {
    await AsyncStorage.setItem(PREFIX + key, dataUrl);
    return true;
  } catch (e) {
    return false;
  }
}

/// Photo padho. Na mile to khali text.
export async function loadImg(key: string): Promise<string> {
  if (mem[key]) return mem[key];
  try {
    const v = await AsyncStorage.getItem(PREFIX + key);
    if (v) {
      mem[key] = v;
      return v;
    }
  } catch (e) {
    // kuch nahi
  }
  return '';
}

/// Photos hamesha ke liye hatao.
export function dropImgs(keys: string[]): void {
  keys.forEach((k) => {
    if (!k) return;
    delete mem[k];
    AsyncStorage.removeItem(PREFIX + k).catch(() => {});
  });
}
