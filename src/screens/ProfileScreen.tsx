import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GOOGLE_WEB_CLIENT_ID, googleConfigured } from '../auth/googleConfig';
import { googleCredential, preloadGoogle } from '../auth/googleNative';
import { Coin } from '../components/Chrome';
import { Profile, phoneOk } from '../data/profile';
import { authMessage, FbError } from '../fb/rest';
import { useAuth } from '../fb/AuthContext';
import { PINK, useColors } from '../theme';

/// Google login ki galti ko aam bhasha me badlo.
export function googleMessage(e: any): string {
  if (e instanceof FbError) return authMessage(e);
  const m = String((e && (e.code || e.message)) || '');
  if (/PLAY_SERVICES/i.test(m)) return 'Is phone me Google Play Services nahi mili ya purani hai.';
  if (/DEVELOPER_ERROR|^10$|\b10\b/.test(m))
    return 'Google login ka setup adhoora hai (Firebase me SHA-1 aur Web client ID check karo).';
  if (/NO_ID_TOKEN/.test(m)) return 'Google ne token nahi diya. Web client ID sahi hai ya nahi check karo.';
  if (/GOOGLE_SCRIPT/.test(m)) return 'Google ki script nahi khuli. Internet check karo.';
  if (/popup/i.test(m)) return 'Popup block ho gaya. Browser me popup allow karo.';
  if (/origin|redirect_uri/i.test(m)) return 'Is website ka address Google ke "Authorized JavaScript origins" me jodna hoga.';
  if (/Network|network|fetch/.test(m)) return 'Internet check karo aur dobara try karo.';
  return 'Google login nahi ho paya. Dobara koshish karo.';
}

type Props = {
  profile: Profile;
  onSaveProfile: (p: Profile) => void;
  onBack: () => void;
  toast: (msg: string) => void;
};

/// Login / naya account / account ki jaankari.
export function ProfileScreen({ profile, onSaveProfile, onBack, toast }: Props) {
  const c = useColors();
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [name, setName] = useState(profile.name === 'Tum' ? '' : profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [busy, setBusy] = useState(false);

  // Web par Google ki script pehle se mangwa lo (popup turant khule)
  useEffect(() => {
    if (googleConfigured()) preloadGoogle();
  }, []);

  const field = [
    styles.input,
    { backgroundColor: c.surface, borderColor: c.line, color: c.text },
  ];

  const checkEmailPass = (): boolean => {
    if (!email.trim() || pass.length < 6) {
      toast('Sahi email aur 6+ letters ka password daalo');
      return false;
    }
    return true;
  };

  const doLogin = async () => {
    if (busy || !checkEmailPass()) return;
    setBusy(true);
    try {
      await auth.signIn(email, pass);
      toast('Login ho gaya');
    } catch (e) {
      toast(authMessage(e));
    }
    setBusy(false);
  };

  const doSignup = async () => {
    if (busy || !checkEmailPass()) return;
    if (name.trim().length < 2) {
      toast('Apna naam daalo (kahani me yahi naam use hoga)');
      return;
    }
    if (!phoneOk(phone)) {
      toast('Sahi phone number daalo (10 ank)');
      return;
    }
    setBusy(true);
    try {
      await auth.signUp(email, pass);
      onSaveProfile({ name: name.trim(), phone: phone.trim() });
      toast('Account ban gaya');
    } catch (e) {
      toast(authMessage(e));
    }
    setBusy(false);
  };

  const doGoogle = async () => {
    if (busy) return;
    if (!googleConfigured()) {
      toast('Google login ke liye src/auth/googleConfig.ts me Web client ID daalna baaki hai');
      return;
    }
    setBusy(true);
    try {
      const cred = await googleCredential(GOOGLE_WEB_CLIENT_ID);
      if (cred.cancelled) {
        setBusy(false);
        return;
      }
      const r = await auth.signInGoogle(cred.kind, cred.token);
      if ((profile.name === 'Tum' || !profile.name) && r.displayName) {
        const first = r.displayName.trim().split(/\s+/)[0];
        if (first.length >= 2) onSaveProfile({ name: first, phone: profile.phone });
      }
      toast('Google se login ho gaya');
    } catch (e) {
      toast(googleMessage(e));
    }
    setBusy(false);
  };

  const doReset = async () => {
    if (busy) return;
    if (!email.trim()) {
      toast('Pehle upar apna email likho, phir "Password bhool gaye?" dabao');
      return;
    }
    setBusy(true);
    try {
      await auth.resetPassword(email);
      toast('Password badalne ki link email par bhej di');
    } catch (e) {
      toast(authMessage(e));
    }
    setBusy(false);
  };

  const saveDetails = () => {
    if (name.trim().length < 2) {
      toast('Apna naam daalo');
      return;
    }
    if (!phoneOk(phone)) {
      toast('Sahi phone number daalo (10 ank)');
      return;
    }
    onSaveProfile({ name: name.trim(), phone: phone.trim() });
    toast('Save ho gaya');
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={styles.bar}>
        <Pressable accessibilityLabel="Wapas" onPress={onBack} style={styles.back}>
          <Ionicons name="arrow-back" size={26} color={c.text} />
        </Pressable>
        <Text style={[styles.barT, { color: c.text }]}>
          {auth.user ? 'Profile' : 'Login'}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        {auth.user ? (
          <View>
            <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
              <Text style={[styles.label, { color: c.muted }]}>Email</Text>
              <Text style={[styles.value, { color: c.text }]}>{auth.user.email}</Text>
              <View style={styles.coinRow}>
                <Coin size={32} />
                <Text style={[styles.coinT, { color: c.text }]}>
                  {auth.coins == null ? '...' : String(auth.coins)} coins
                </Text>
              </View>
              <Text style={[styles.hint, { color: c.muted }]}>
                Har AI jawab par 10 coins lagte hain. Coins kharidna agle step me aayega.
              </Text>
            </View>

            <Text style={[styles.sec, { color: c.text }]}>Aapki jaankari</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Aapka naam (kahani me yahi naam)"
              placeholderTextColor={c.muted}
              style={field}
            />
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Phone number (10 ank)"
              placeholderTextColor={c.muted}
              keyboardType="phone-pad"
              style={field}
            />
            <Pressable onPress={saveDetails} style={[styles.btn, { backgroundColor: PINK }]}>
              <Text style={styles.btnT}>Save karo</Text>
            </Pressable>
            <Pressable
              onPress={async () => {
                await auth.signOut();
                toast('Logout ho gaya');
              }}
              style={[styles.btn2, { backgroundColor: c.surface2 }]}
            >
              <Text style={[styles.btn2T, { color: c.text }]}>Logout</Text>
            </Pressable>
          </View>
        ) : (
          <View>
            <Text style={[styles.lead, { color: c.muted }]}>
              Chat ke liye login zaroori hai. Naye account par free coins milte hain.
            </Text>
            <Pressable
              accessibilityLabel="Google se login karo"
              onPress={doGoogle}
              disabled={busy}
              style={[styles.google, { opacity: busy ? 0.6 : 1 }]}
            >
              <Ionicons name="logo-google" size={22} color="#1f1f1f" />
              <Text style={styles.googleT}>Google se login karo</Text>
            </Pressable>
            <Text style={[styles.or, { color: c.muted }]}>ya email se</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor={c.muted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              style={field}
            />
            <TextInput
              value={pass}
              onChangeText={setPass}
              placeholder="Password (6+ letters)"
              placeholderTextColor={c.muted}
              secureTextEntry
              autoCapitalize="none"
              style={field}
            />
            <Pressable
              onPress={doLogin}
              disabled={busy}
              style={[styles.btn, { backgroundColor: PINK, opacity: busy ? 0.6 : 1 }]}
            >
              <Text style={styles.btnT}>{busy ? 'Ruko...' : 'Login'}</Text>
            </Pressable>
            <Pressable onPress={doReset} style={styles.linkBtn}>
              <Text style={[styles.link, { color: PINK }]}>Password bhool gaye?</Text>
            </Pressable>

            <Text style={[styles.sec, { color: c.text }]}>Naya account banana hai?</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Aapka naam (kahani me yahi naam)"
              placeholderTextColor={c.muted}
              style={field}
            />
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Phone number (10 ank)"
              placeholderTextColor={c.muted}
              keyboardType="phone-pad"
              style={field}
            />
            <Pressable
              onPress={doSignup}
              disabled={busy}
              style={[styles.btn2, { backgroundColor: c.surface2, opacity: busy ? 0.6 : 1 }]}
            >
              <Text style={[styles.btn2T, { color: c.text }]}>Naya account banao</Text>
            </Pressable>
            <Text style={[styles.hint, { color: c.muted }]}>
              Upar email aur password bhi bharo, phir naam aur phone daal kar "Naya account banao" dabao.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 56 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  barT: { flex: 1, fontSize: 20, fontWeight: '700' },
  body: { padding: 20, paddingBottom: 60 },
  lead: { fontSize: 15, lineHeight: 22, marginBottom: 16 },
  input: {
    height: 52,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 17,
    marginBottom: 12,
  },
  google: {
    height: 52,
    borderRadius: 99,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  googleT: { color: '#1f1f1f', fontSize: 17, fontWeight: '600' },
  or: { textAlign: 'center', fontSize: 14, marginVertical: 14 },
  btn: { height: 52, borderRadius: 99, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  btnT: { color: '#1a0b12', fontSize: 17, fontWeight: '700' },
  btn2: { height: 52, borderRadius: 99, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  btn2T: { fontSize: 17, fontWeight: '600' },
  linkBtn: { alignSelf: 'center', paddingVertical: 14 },
  link: { fontSize: 15, fontWeight: '600' },
  sec: { fontSize: 18, fontWeight: '700', marginTop: 22, marginBottom: 12 },
  card: { borderWidth: 1, borderRadius: 20, padding: 18 },
  label: { fontSize: 13 },
  value: { fontSize: 17, fontWeight: '600', marginTop: 2, marginBottom: 16 },
  coinRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  coinT: { fontSize: 22, fontWeight: '700' },
  hint: { fontSize: 13, lineHeight: 19, marginTop: 12 },
});
