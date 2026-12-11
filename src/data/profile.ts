import AsyncStorage from '@react-native-async-storage/async-storage';

export type Profile = { name: string; phone: string; avatar: string };

export const DEFAULT_PROFILE: Profile = { name: 'Tum', phone: '', avatar: '' };

const KEY = 'kc.profile.v1';

export const phoneKey = (p: string): string => (p || '').replace(/[^\d+]/g, '');
export const phoneOk = (p: string): boolean => phoneKey(p).replace(/\D/g, '').length >= 10;

export async function loadProfile(): Promise<Profile> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return DEFAULT_PROFILE;
    const j = JSON.parse(raw);
    return {
      name: typeof j.name === 'string' && j.name.trim() ? j.name.trim() : 'Tum',
      phone: typeof j.phone === 'string' ? j.phone : '',
      avatar: typeof j.avatar === 'string' ? j.avatar : '',
    };
  } catch (e) {
    return DEFAULT_PROFILE;
  }
}

export async function saveProfile(p: Profile): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(p));
  } catch (e) {
    // save na ho to bhi app chale
  }
}
