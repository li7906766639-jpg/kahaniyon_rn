import * as ImagePicker from 'expo-image-picker';

/// Gallery se photo chuno (chhoti kar ke, data URL me). null = kuch nahi chuna.
/// Bahut badi photo ho to error phenkta hai.
export async function pickAvatar(): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.25,
    base64: true,
  });
  if (r.canceled || !r.assets || !r.assets[0]) return null;
  const a = r.assets[0];
  if (!a.base64) throw new Error('PHOTO_NO_DATA');
  if (a.base64.length > 700000) throw new Error('PHOTO_TOO_BIG');
  const mime = a.mimeType && a.mimeType.indexOf('image/') === 0 ? a.mimeType : 'image/jpeg';
  return 'data:' + mime + ';base64,' + a.base64;
}
