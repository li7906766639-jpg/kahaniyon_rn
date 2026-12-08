import { GoogleSignin } from '@react-native-google-signin/google-signin';

/* Android app me Google login (phone ka asli Google account chooser). */

export type GoogleCred =
  | { cancelled: true }
  | { cancelled?: false; kind: 'id_token' | 'access_token'; token: string };

let configuredFor = '';

/// Web preview ke liye khali (Android me iski zaroorat nahi).
export function preloadGoogle(): void {}

export async function googleCredential(webClientId: string): Promise<GoogleCred> {
  if (configuredFor !== webClientId) {
    GoogleSignin.configure({ webClientId, scopes: ['email', 'profile'] });
    configuredFor = webClientId;
  }
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  try {
    await GoogleSignin.signOut(); // taaki har baar account chunne ka option aaye
  } catch (e) {
    // pehle se logout tha
  }
  let r: any;
  try {
    r = await GoogleSignin.signIn();
  } catch (e: any) {
    if (e && (e.code === 'SIGN_IN_CANCELLED' || String(e.code) === '12501')) {
      return { cancelled: true };
    }
    throw e;
  }
  if (r && r.type === 'cancelled') return { cancelled: true };
  const data = r && r.data ? r.data : r; // naye aur purane version dono chalein
  const idToken = data && data.idToken;
  if (!idToken) throw new Error('NO_ID_TOKEN');
  return { kind: 'id_token', token: String(idToken) };
}
