/// Google login ke liye ye ek line badalni hai.
///
/// Kahan se milega:
/// Firebase Console > Authentication > Sign-in method > Google > "Web SDK configuration"
/// me "Web client ID" (aisa dikhta hai: 123456789-abcdef.apps.googleusercontent.com).
/// Use yahan quotes ke andar paste karo.
export const GOOGLE_WEB_CLIENT_ID = '1049269813157-bdlfirpon2akhhuo00ggs9fdarlntgsb.apps.googleusercontent.com';

export const googleConfigured = (): boolean =>
  GOOGLE_WEB_CLIENT_ID.indexOf('PASTE') !== 0 && GOOGLE_WEB_CLIENT_ID.indexOf('.apps.googleusercontent.com') > 0;
