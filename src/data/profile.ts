import AsyncStorage from '@react-native-async-storage/async-storage';

export type Gender = 'male' | 'female';

export type Profile = {
  name: string;
  phone: string;
  avatar: string;
  /// 'male' (ladka) ya 'female' (ladki). Zaroori hai, koi teesra option nahi.
  gender: Gender | '';
  /// Janam tarikh, YYYY-MM-DD
  dob?: string;
  /// Welcome screen poori ho chuki hai (login + jaankari + gender + 18+)
  onboarded?: boolean;
};

export const DEFAULT_PROFILE: Profile = {
  name: 'Tum',
  phone: '',
  avatar: '',
  gender: '',
  dob: '',
  onboarded: false,
};

const KEY = 'kc.profile.v1';

export const phoneKey = (p: string): string => (p || '').replace(/[^\d+]/g, '');
export const phoneOk = (p: string): boolean => phoneKey(p).replace(/\D/g, '').length >= 10;

export async function loadProfile(): Promise<Profile> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return DEFAULT_PROFILE;
    const j = JSON.parse(raw);
    const gender: Gender | '' = j.gender === 'male' || j.gender === 'female' ? j.gender : '';
    return {
      name: typeof j.name === 'string' && j.name.trim() ? j.name.trim() : 'Tum',
      phone: typeof j.phone === 'string' ? j.phone : '',
      avatar: typeof j.avatar === 'string' ? j.avatar : '',
      gender,
      dob: typeof j.dob === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(j.dob) ? j.dob : '',
      // Gender nahi chuna gaya ho to Welcome screen phir se dikhe
      onboarded: j.onboarded === true && gender !== '',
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
