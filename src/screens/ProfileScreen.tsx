import React, { useEffect, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { BusyOverlay } from '../components/BusyOverlay';
import { Coin } from '../components/Chrome';
import { ProfileSheets, SheetKey } from '../components/ProfileSheets';
import { Sheet, SheetButton } from '../components/Sheet';
import { CONFIG } from '../config';
import type { AppInfo } from '../data/appInfo';
import type { ChatMap } from '../data/chats';
import { fmtC } from '../data/coins';
import type { Profile } from '../data/profile';
import { shareText } from '../data/share';
import { splashStatus } from '../data/splash';
import { useAuth } from '../fb/AuthContext';
import { useColors } from '../theme';
import type { Story } from '../types';
import { LoginScreen } from './LoginScreen';

const GOLD = '#f5b83d';

type Props = {
  info: AppInfo;
  profile: Profile;
  onSaveProfile: (p: Profile) => void;
  stories: Story[];
  chats: ChatMap;
  coins: number | null;
  onBack: () => void;
  onCoins: () => void;
  onHistory: () => void;
  onAccount: () => void;
  onOpenChat: (s: Story) => void;
  toast: (m: string) => void;
};

type Item = {
  key: string;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  danger?: boolean;
};

const ITEMS: Item[] = [
  { key: 'details', label: 'Profile Details', icon: 'person' },
  { key: 'msghist', label: 'Message History', icon: 'time-outline' },
  { key: 'purch', label: 'Purchase History', icon: 'time-outline' },
  { key: 'account', label: 'Account setting', icon: 'settings-outline' },
  { key: 'support', label: 'Support', icon: 'headset-outline' },
  { key: 'faq', label: 'FAQ', icon: 'help-circle-outline' },
  { key: 'rate', label: 'Rate us', icon: 'star-outline' },
  { key: 'share', label: 'Share App', icon: 'share-outline' },
  { key: 'tos', label: 'Terms of Service', icon: 'shield-checkmark-outline' },
  { key: 'privacy', label: 'Privacy Policy', icon: 'document-text-outline' },
  { key: 'refund', label: 'Refund Policy', icon: 'card-outline' },
  { key: 'logout', label: 'Log out', icon: 'log-out-outline', danger: true },
];

/// Profile screen: account card, coins buttons, aur options ka grid.
/// Sirf upar-neeche scroll hota hai, left-right nahi.
export function ProfileScreen(p: Props) {
  const c = useColors();
  const auth = useAuth();
  const { width: W } = useWindowDimensions();
  const [sheet, setSheet] = useState<SheetKey>(null);
  const [spl, setSpl] = useState('');
  const [askLogout, setAskLogout] = useState(false); // "Log out karna hai?" poochne wala dabba
  const [loggingOut, setLoggingOut] = useState(false); // logout ke waqt ghumne wala
  const splCount = Number(p.info.splashCount) || 0;
  useEffect(() => {
    splashStatus(splCount).then(setSpl);
  }, [splCount]);

  if (!auth.user) {
    return (
      <LoginScreen
        info={p.info}
        profile={p.profile}
        onSaveProfile={p.onSaveProfile}
        onBack={p.onBack}
        toast={p.toast}
      />
    );
  }

  const user = auth.user;
  const name = p.profile.name && p.profile.name !== 'Tum' ? p.profile.name : (user.email || '').split('@')[0];
  const balSize = Math.max(30, Math.min(48, Math.round(W * 0.115)));
  // 2 barabar kolum (20 + 20 padding, 12 beech ka gap) + thodi extra jagah, taaki doosra dibba neeche na jaye
  const itemW = Math.floor((W - 40 - 16) / 2);
  const brand = (p.info.appName as string) || CONFIG.appName;

  /// Confirm ke baad: thodi der ghumne wala, phir seedha welcome screen
  const doLogout = async () => {
    setAskLogout(false);
    setLoggingOut(true);
    await new Promise<void>((r) => setTimeout(r, 1000));
    // Dono badlav ek saath, taaki beech me koi purani screen na jhalke
    const out = auth.signOut();
    p.onSaveProfile({ ...p.profile, onboarded: false });
    await out;
    setLoggingOut(false);
    p.toast('Logout ho gaya');
  };

  const act = async (k: string) => {
    if (k === 'details') setSheet('details');
    else if (k === 'msghist') setSheet('history');
    else if (k === 'purch') p.onHistory();
    else if (k === 'account') p.onAccount();
    else if (k === 'support') setSheet('support');
    else if (k === 'faq') setSheet('faq');
    else if (k === 'tos' || k === 'privacy' || k === 'refund') setSheet(k);
    else if (k === 'rate') {
      const url = String(p.info.playstore || '').trim();
      if (url) Linking.openURL(url).catch(() => p.toast('Link nahi khul paya'));
      else p.toast('App abhi Play Store par live nahi hai');
    } else if (k === 'share') {
      const r = await shareText('Kahaniyon \u2014 AI ke saath kahani chat karo', CONFIG.siteUrl);
      if (r === 'copied') p.toast('Link copy ho gaya');
      else if (r === 'failed') p.toast('Share nahi ho paya');
    } else if (k === 'logout') {
      setAskLogout(true);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.body}
        showsHorizontalScrollIndicator={false}
        alwaysBounceHorizontal={false}
      >
        <Pressable accessibilityLabel="Wapas" onPress={p.onBack} style={styles.back}>
          <Ionicons name="arrow-back" size={28} color={c.text} />
        </Pressable>

        <LinearGradient
          colors={['#1c1d23', '#251e0f']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}
        >
          <View style={styles.cardTop}>
            <Text numberOfLines={1} style={styles.brand}>
              {brand}
            </Text>
            <Coin size={52} />
          </View>
          <View style={styles.balRow}>
            <LinearGradient
              colors={['#e8c15f', '#b8861f']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.chip}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.balLabel}>COINS BALANCE</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.bal, { fontSize: balSize }]}>
                {p.coins == null ? '...' : String(Math.round(p.coins))}
              </Text>
            </View>
          </View>
          <View style={styles.cardBot}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={styles.holder}>
                {name.toUpperCase().split('').join(' ')}
              </Text>
              <Text numberOfLines={1} style={styles.email}>
                {user.email}
              </Text>
            </View>
            <View style={styles.avRing}>
              {p.profile.avatar ? (
                <Image source={{ uri: p.profile.avatar }} style={styles.avImg} />
              ) : (
                <Ionicons name="person" size={36} color={GOLD} />
              )}
            </View>
          </View>
        </LinearGradient>

        <View style={styles.two}>
          <Pressable onPress={p.onCoins} style={[styles.big, { backgroundColor: GOLD }]}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.bigT}>
              Coins add karo
            </Text>
          </Pressable>
          <Pressable onPress={p.onHistory} style={[styles.big, styles.bigO]}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.bigT, { color: GOLD }]}>
              Purchase History
            </Text>
          </Pressable>
        </View>

        <View style={styles.grid}>
          {ITEMS.map((it) => (
            <Pressable
              key={it.key}
              accessibilityLabel={it.label}
              onPress={() => act(it.key)}
              style={[styles.item, { width: itemW }, it.danger && styles.itemDanger]}
            >
              <Ionicons name={it.icon} size={26} color={it.danger ? '#ff6b5e' : GOLD} />
              <Text style={[styles.itemT, { color: it.danger ? '#ff6b5e' : '#f5f2ee' }]}>
                {it.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.made, { color: c.muted }]}>{'Made with \u2764\uFE0F in India'}</Text>
        <Text style={[styles.ver, { color: c.muted }]}>{'v' + String(p.info.version || '').replace(/^v+/i, '')}</Text>
        <Text style={[styles.ver, { color: c.muted }]}>{'User ID: ' + user.uid.slice(0, 8)}</Text>
        <Text style={[styles.ver, { color: c.muted }]}>{name}</Text>
        <Text style={[styles.ver, { color: c.muted }]}>{'Splash: ' + spl}</Text>
      </ScrollView>

      <Sheet
        visible={askLogout}
        onClose={() => setAskLogout(false)}
        title="Log out"
        text="Aap logout ho jaoge aur seedha pehli (welcome) screen par pahunchoge. Aage badhein?"
      >
        <SheetButton label="Haan, logout karo" kind="danger" onPress={doLogout} />
        <SheetButton label="Cancel" kind="ghost" onPress={() => setAskLogout(false)} />
      </Sheet>
      <BusyOverlay visible={loggingOut} text="Logout ho raha hai..." />

      <ProfileSheets
        which={sheet}
        onClose={() => setSheet(null)}
        info={p.info}
        profile={p.profile}
        onSaveProfile={p.onSaveProfile}
        stories={p.stories}
        chats={p.chats}
        onOpenChat={p.onOpenChat}
        toast={p.toast}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingBottom: 50 },
  back: { width: 48, height: 56, justifyContent: 'center' },
  card: {
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(245,184,61,0.35)',
    padding: 22,
    overflow: 'hidden',
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flex: 1, color: GOLD, fontSize: 36, fontWeight: '700', letterSpacing: 1 },
  balRow: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 26 },
  chip: { width: 84, height: 62, borderRadius: 14 },
  balLabel: { color: '#a9a7a2', fontSize: 14, letterSpacing: 4 },
  bal: { color: '#fff', fontWeight: '800', letterSpacing: 3, marginTop: 2 },
  cardBot: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 26 },
  holder: { color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: 2 },
  email: { color: '#a9a7a2', fontSize: 17, marginTop: 6 },
  avRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: GOLD,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1b1b1f',
  },
  avImg: { width: 76, height: 76 },
  two: { flexDirection: 'row', gap: 12, marginTop: 18 },
  big: {
    flex: 1,
    minWidth: 0,
    height: 62,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  bigO: { borderWidth: 3, borderColor: GOLD },
  bigT: { color: '#1a1305', fontSize: 16, fontWeight: '800', textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 },
  item: {
    minHeight: 68,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    backgroundColor: '#121216',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  itemDanger: { backgroundColor: '#1d1111', borderColor: 'rgba(255,107,94,0.35)' },
  itemT: { flex: 1, minWidth: 0, fontSize: 16, fontWeight: '700', lineHeight: 20 },
  made: { textAlign: 'center', fontSize: 17, marginTop: 28 },
  ver: { textAlign: 'center', fontSize: 14, marginTop: 8 },
});
