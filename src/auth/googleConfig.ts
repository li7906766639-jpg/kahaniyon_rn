/// Google login ke liye ye ek line badalni hai.
///
/// Kahan se milega:
/// Firebase Console > Authentication > Sign-in method > Google > "Web SDK configuration"
/// me "Web client ID" (aisa dikhta hai: 123456789-abcdef.apps.googleusercontent.com).
/// Use yahan quotes ke andar paste karo.
///
/// Dhyan: ID ka shuru ka number (446730453971) Firebase project "kahaniyon-app" ka number hai.
/// Agar kabhi doosre project ki ID daalo to Google login "Firebase ne nahi mana" ya "setup adhoora" kehta hai.
export const GOOGLE_WEB_CLIENT_ID = '446730453971-t505ajjv7cem8v4m8tgk33gqitbglh9l.apps.googleusercontent.com';

export const googleConfigured = (): boolean =>
  GOOGLE_WEB_CLIENT_ID.indexOf('PASTE') !== 0 && GOOGLE_WEB_CLIENT_ID.indexOf('.apps.googleusercontent.com') > 0;
