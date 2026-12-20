import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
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
import { BusyOverlay } from '../components/BusyOverlay';
import { LegalSheet } from '../components/ProfileSheets';
import { CONFIG } from '../config';
import type { AppInfo } from '../data/appInfo';
import type { LegalKey } from '../data/links';
import { phoneOk, Profile } from '../data/profile';
import { useAuth } from '../fb/AuthContext';
import { authMessage } from '../fb/rest';
import { DISPLAY_FONT, PINK, useColors } from '../theme';
import { googleMessage } from './LoginScreen';

/* Welcome screen (index.html ke welcomeView jaisi), par ek ke baad ek kadam me:
   1) Login ka tareeka chuno: Google ya Email (har button apni alag screen kholta hai)
   2) Login ke baad: naam, phone, gender (optional), janam tarikh (18+ zaroori)
   3) "Shuru karo" */

const pad2 = (n: number): string => (n < 10 ? '0' : '') + n;

/// Din, mahina, saal se tarikh (YYYY-MM-DD). Galat ya aage ki tarikh = null.
function dobFrom(d: string, m: string, y: string): string | null {
  if (!/^\d{1,2}$/.test(d) || !/^\d{1,2}$/.test(m) || !/^\d{4}$/.test(y)) return null;
  const dd = parseInt(d, 10);
  const mm = parseInt(m, 10);
  const yy = parseInt(y, 10);
  if (yy < 1900) return null;
  const t = new Date(yy, mm - 1, dd);
  if (t.getFullYear() !== yy || t.getMonth() !== mm - 1 || t.getDate() !== dd) return null;
  return yy + '-' + pad2(mm) + '-' + pad2(dd);
}

/// Janam tarikh se umar (index.html ke ageFromDob jaisa). null = tarikh galat.
function ageFromDob(v: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
  if (!m) return null;
  const y = +m[1];
  const mo = +m[2];
  const d = +m[3];
  const t = new Date();
  if (y < 1900) return null;
  let a = t.getFullYear() - y;
  if (t.getMonth() + 1 < mo || (t.getMonth() + 1 === mo && t.getDate() < d)) a--;
  return a < 0 ? null : a;
}

type Props = {
  info: AppInfo;
  profile: Profile;
  /// "Shuru karo" dabane par poori jaankari ke saath
  onFinish: (p: Profile) => void;
  toast: (m: string) => void;
};

export function WelcomeScreen({ info, profile, onFinish, toast }: Props) {
  const c = useColors();
  const auth = useAuth();
  const user = auth.user;

  const [mode, setMode] = useState<'choose' | 'email'>('choose');
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false); // "Shuru karo" dabane ke baad ghumne wala
  const [legal, setLegal] = useState<LegalKey | null>(null);

  const [name, setName] = useState(profile.name === 'Tum' ? '' : profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [gender, setGender] = useState(profile.gender || '');
  const [dd, setDd] = useState(profile.dob ? profile.dob.slice(8, 10) : '');
  const [mm, setMm] = useState(profile.dob ? profile.dob.slice(5, 7) : '');
  const [yy, setYy] = useState(profile.dob ? profile.dob.slice(0, 4) : '');
  const mRef = useRef<TextInput>(null);
  const yRef = useRef<TextInput>(null);

  const brand = String((info.appName as string) || CONFIG.appName).toLowerCase();

  const dobStr = dobFrom(dd, mm, yy);
  const age = dobStr ? ageFromDob(dobStr) : null;
  const adult = age !== null && age >= 18;

  // Web par Google ki script pehle se mangwa lo (popup turant khule)
  useEffect(() => {
    if (googleConfigured()) preloadGoogle();
  }, []);

  // Janam tarikh poori likhte hi 18 se kam ho to turant batao
  useEffect(() => {
    if (dobStr && age !== null && age < 18) {
      toast('Ye app sirf 18 saal ya usse zyada umar walon ke liye hai.');
    }
  }, [dobStr]); // eslint-disable-line react-hooks/exhaustive-deps

  const field = [
    styles.input,
    { backgroundColor: c.surface, borderColor: c.line, color: c.text },
  ];

  /* ---------- login ke kaam ---------- */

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
      if (r.displayName) setName((prev) => prev || r.displayName.trim());
      toast('Google se login ho gaya');
    } catch (e) {
      toast(googleMessage(e));
    }
    setBusy(false);
  };

  const checkEmailPass = (): boolean => {
    if (!email.trim() || pass.length < 6) {
      toast('Sahi email aur 6+ letters ka password daalo');
      return false;
    }
    return true;
  };

  const doEmail = async () => {
    if (busy || !checkEmailPass()) return;
    setBusy(true);
    try {
      if (signup) {
        await auth.signUp(email, pass);
        toast('Account ban gaya');
      } else {
        await auth.signIn(email, pass);
        toast('Login ho gaya');
      }
    } catch (e) {
      toast(authMessage(e));
    }
    setBusy(false);
  };

  const doReset = async () => {
    if (busy) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      toast('Pehle apna email daalo, phir "Password bhool gaye?" dabao.');
      return;
    }
    setBusy(true);
    try {
      await auth.resetPassword(email);
      toast('Password badalne ka link email par bhej diya. Inbox aur Spam dono dekho.');
    } catch (e) {
      toast(authMessage(e));
    }
    setBusy(false);
  };

  const otherAccount = async () => {
    if (busy) return;
    await auth.signOut();
    setMode('choose');
    setPass('');
  };

  /* ---------- "Shuru karo" ---------- */

  const finish = () => {
    if (starting) return;
    if (!user) {
      toast('Pehle login karo. Login ke bina aage nahi badh sakte.');
      return;
    }
    const n = name.trim();
    if (n.length < 2) {
      toast('Apna naam likho (kam se kam 2 akshar)');
      return;
    }
    if (!phoneOk(phone)) {
      toast('Sahi phone number daalo (10 ank)');
      return;
    }
    if (!dobStr || age === null) {
      toast('Apni janam tarikh (din, mahina, saal) daalo.');
      return;
    }
    if (age < 18) {
      toast('Ye app sirf 18 saal ya usse zyada umar walon ke liye hai.');
      return;
    }
    // Thodi der gol-gol ghumne wala dikhao, phir aage badho
    Keyboard.dismiss();
    setStarting(true);
    setTimeout(() => {
      onFinish({
        name: n,
        phone: phone.trim(),
        avatar: profile.avatar,
        gender,
        dob: dobStr,
        onboarded: true,
      });
    }, 1000);
  };

  /* ---------- screen ---------- */

  const step: 'choose' | 'email' | 'details' = user ? 'details' : mode;
  // Jaankari wali screen chhoti aur tight (jagah kam), baaki screens waisi hi
  const cmp = step === 'details';
  const fieldC = [
    styles.input,
    styles.inputC,
    { backgroundColor: c.surface, borderColor: c.line, color: c.text },
  ];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.body, cmp && styles.bodyC]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.logo, cmp && styles.logoC, { color: c.text, fontFamily: DISPLAY_FONT }]}>
          {brand}
          <Text style={{ color: PINK }}>.</Text>
        </Text>
        <Text style={[styles.sub, cmp && styles.subC, { color: c.muted }]}>
          {step === 'details'
            ? 'Apni thodi si jaankari bata do'
            : 'Shuru karne ke liye pehle login karo'}
        </Text>

        {step === 'choose' ? (
          <View style={styles.box}>
            <View style={[styles.note, { backgroundColor: c.surface, borderColor: c.line }]}>
              <Text style={[styles.noteT, { color: c.text }]}>
                Login zaroori hai. Apne sahi account se login karo. Naye account par free coins milte hain.
              </Text>
            </View>
            <Pressable
              accessibilityLabel="Google se login karo"
              onPress={doGoogle}
              disabled={busy}
              style={[styles.google, { opacity: busy ? 0.6 : 1 }]}
            >
              <Ionicons name="logo-google" size={22} color="#1f1f1f" />
              <Text style={styles.googleT}>{busy ? 'Ruko...' : 'Google se login karo'}</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Email se login karo"
              onPress={() => setMode('email')}
              disabled={busy}
              style={[styles.emailBtn, { backgroundColor: c.surface2, borderColor: c.line }]}
            >
              <Ionicons name="mail-outline" size={22} color={c.text} />
              <Text style={[styles.emailBtnT, { color: c.text }]}>Email se login karo</Text>
            </Pressable>
            <View style={styles.legalRow}>
              <Pressable onPress={() => setLegal('tos')}>
                <Text style={[styles.legalLink, { color: c.muted }]}>Terms of Service</Text>
              </Pressable>
              <Text style={{ color: c.muted }}>{'  \u00B7  '}</Text>
              <Pressable onPress={() => setLegal('privacy')}>
                <Text style={[styles.legalLink, { color: c.muted }]}>Privacy Policy</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {step === 'email' ? (
          <View style={styles.box}>
            <Pressable
              accessibilityLabel="Wapas"
              onPress={() => setMode('choose')}
              style={styles.backRow}
            >
              <Ionicons name="arrow-back" size={22} color={c.muted} />
              <Text style={[styles.backT, { color: c.muted }]}>Dusra tareeka</Text>
            </Pressable>
            <Text style={[styles.h, { color: c.text }]}>
              {signup ? 'Naya account banao' : 'Email se login'}
            </Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="tum@example.com"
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
              onPress={doEmail}
              disabled={busy}
              style={[styles.btn, { backgroundColor: PINK, opacity: busy ? 0.6 : 1 }]}
            >
              <Text style={styles.btnT}>
                {busy ? 'Ruko...' : signup ? 'Account banao' : 'Login karo'}
              </Text>
            </Pressable>
            {!signup ? (
              <Pressable onPress={doReset} style={styles.linkBtn}>
                <Text style={[styles.link, { color: c.muted }]}>Password bhool gaye?</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => setSignup(!signup)} style={styles.linkBtn}>
              <Text style={[styles.link, { color: PINK }]}>
                {signup ? 'Pehle se account hai? Login karo' : 'Naya account banao'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {step === 'details' ? (
          <View style={styles.box}>
            <View style={[styles.okBox, styles.okBoxC]}>
              <Text style={[styles.okT, { color: c.text }]} numberOfLines={1}>
                {'\u2713 Login ho gaya: '}
                <Text style={{ fontWeight: '700' }}>{user ? user.email || 'account' : ''}</Text>
              </Text>
            </View>

            <Text style={[styles.labelC, { color: c.text }]}>Tumhara naam</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Naam likho"
              placeholderTextColor={c.muted}
              style={fieldC}
            />

            <Text style={[styles.labelC, { color: c.text }]}>Phone number</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="+91XXXXXXXXXX"
              placeholderTextColor={c.muted}
              keyboardType="phone-pad"
              style={fieldC}
            />

            <View style={styles.gLine}>
              <Text style={[styles.labelC, { color: c.text, marginBottom: 0 }]}>Tum (optional)</Text>
              <View style={styles.gRowC}>
                {(['male', 'female'] as const).map((g) => {
                  const on = gender === g;
                  return (
                    <Pressable
                      key={g}
                      accessibilityLabel={g === 'male' ? 'Male' : 'Female'}
                      onPress={() => setGender(on ? '' : g)}
                      style={[
                        styles.gchipC,
                        { backgroundColor: on ? PINK : c.surface2, borderColor: on ? PINK : c.line },
                      ]}
                    >
                      <Text style={{ color: on ? '#1a0b12' : c.text, fontWeight: '700', fontSize: 15 }}>
                        {g === 'male' ? 'Male' : 'Female'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <Text style={[styles.smallC, { color: c.muted }]}>
              Ye sirf support aur tumhare experience ke liye hai, kisi ko dikhta nahi.
            </Text>

            <Text style={[styles.labelC, { color: c.text }]}>Janam tarikh (Date of birth)</Text>
            <View style={styles.dobRow}>
              <TextInput
                value={dd}
                onChangeText={(t) => {
                  const v = t.replace(/\D/g, '').slice(0, 2);
                  setDd(v);
                  if (v.length === 2 && mRef.current) mRef.current.focus();
                }}
                placeholder="DD"
                placeholderTextColor={c.muted}
                keyboardType="number-pad"
                maxLength={2}
                style={[...fieldC, styles.dobSmall]}
              />
              <TextInput
                ref={mRef}
                value={mm}
                onChangeText={(t) => {
                  const v = t.replace(/\D/g, '').slice(0, 2);
                  setMm(v);
                  if (v.length === 2 && yRef.current) yRef.current.focus();
                }}
                placeholder="MM"
                placeholderTextColor={c.muted}
                keyboardType="number-pad"
                maxLength={2}
                style={[...fieldC, styles.dobSmall]}
              />
              <TextInput
                ref={yRef}
                value={yy}
                onChangeText={(t) => setYy(t.replace(/\D/g, '').slice(0, 4))}
                placeholder="YYYY"
                placeholderTextColor={c.muted}
                keyboardType="number-pad"
                maxLength={4}
                style={[...fieldC, styles.dobBig]}
              />
            </View>
            <Text style={[styles.smallC, { color: c.muted }]}>
              Ye app sirf <Text style={{ fontWeight: '700' }}>18 saal ya usse zyada</Text> umar walon ke liye hai.
            </Text>

            <Pressable
              accessibilityLabel="Shuru karo"
              onPress={finish}
              style={[styles.btn, styles.startBtnC, { backgroundColor: PINK, opacity: user && adult ? 1 : 0.5 }]}
            >
              <Text style={styles.btnT}>Shuru karo</Text>
            </Pressable>

            <Pressable onPress={otherAccount} style={styles.linkBtnC}>
              <Text style={[styles.link, { color: c.muted }]}>Dusre account se login karo</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
      <LegalSheet which={legal} info={info} onClose={() => setLegal(null)} />
      <BusyOverlay visible={starting} text="Aapka account taiyar ho raha hai..." />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 70, paddingBottom: 50, alignItems: 'center' },
  logo: { fontSize: 46, letterSpacing: 0.5, textAlign: 'center' },
  sub: { fontSize: 16, textAlign: 'center', marginTop: 8, marginBottom: 28, lineHeight: 23 },
  box: { width: '100%', maxWidth: 380 },
  note: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 18 },
  noteT: { fontSize: 14.5, lineHeight: 21 },
  google: {
    height: 54,
    borderRadius: 14,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  googleT: { color: '#1f1f1f', fontSize: 17, fontWeight: '700' },
  emailBtn: {
    height: 54,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emailBtnT: { fontSize: 17, fontWeight: '700' },
  legalRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 28,
    flexWrap: 'wrap',
  },
  legalLink: { fontSize: 13.5, textDecorationLine: 'underline' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14, alignSelf: 'flex-start' },
  backT: { fontSize: 15 },
  h: { fontSize: 22, fontWeight: '700', marginBottom: 14 },
  input: {
    height: 52,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 17,
    marginBottom: 12,
  },
  btn: { height: 54, borderRadius: 99, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  btnT: { color: '#1a0b12', fontSize: 17, fontWeight: '700' },
  startBtn: { marginTop: 24 },
  linkBtn: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 10 },
  link: { fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  okBox: {
    backgroundColor: 'rgba(34,197,94,0.14)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 18,
  },
  okT: { fontSize: 14.5 },
  label: { fontSize: 15, fontWeight: '600', marginBottom: 8, marginTop: 4 },
  gRow: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  gchip: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { fontSize: 13, lineHeight: 19, marginBottom: 14 },
  dobRow: { flexDirection: 'row', gap: 10 },
  dobSmall: { flex: 1, textAlign: 'center', paddingHorizontal: 6 },
  dobBig: { flex: 1.6, textAlign: 'center', paddingHorizontal: 6 },
  // ---- Jaankari wali screen: chhota aur tight ----
  bodyC: { paddingTop: 20, paddingBottom: 24 },
  logoC: { fontSize: 34 },
  subC: { fontSize: 14, marginTop: 2, marginBottom: 14, lineHeight: 20 },
  inputC: { height: 46, marginBottom: 8, fontSize: 16 },
  labelC: { fontSize: 14, fontWeight: '600', marginBottom: 5, marginTop: 2 },
  okBoxC: { paddingVertical: 8, marginBottom: 10 },
  gLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2, marginBottom: 4 },
  gRowC: { flexDirection: 'row', gap: 8 },
  gchipC: {
    height: 38,
    minWidth: 84,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallC: { fontSize: 12.5, lineHeight: 17, marginBottom: 8 },
  startBtnC: { height: 50, marginTop: 10 },
  linkBtnC: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 10, marginTop: 2 },
});
