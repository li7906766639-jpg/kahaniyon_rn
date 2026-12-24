import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { Coin } from '../components/Chrome';
import { PaySheet } from '../components/PaySheet';
import type { AppInfo } from '../data/appInfo';
import { COIN_PACKS, DEFAULT_PACK, fmtC } from '../data/coins';
import type { Profile } from '../data/profile';
import { useAuth } from '../fb/AuthContext';

const KEY = 'kc.coinDark';
const INDIGO = '#4a45e0';

const pal = (dark: boolean) =>
  dark
    ? { bg: '#0e0f14', text: '#f3f4fa', sub: '#a4a7ba', card: '#1a1b24', line: '#2a2b38', sel: '#7f7bff', selBg: '#1d1c3a', bar: '#161720', btn: '#5b57f0', ic: '#23242f' }
    : { bg: '#f4f5fb', text: '#14151f', sub: '#5b5e70', card: '#ffffff', line: '#d5d8e6', sel: INDIGO, selBg: '#ecebff', bar: '#ffffff', btn: '#11143a', ic: '#e7e8f3' };

type Props = {
  coins: number | null;
  info: AppInfo;
  profile: Profile;
  buyFrom: { id: string; title: string } | null;
  onBack: () => void;
  /// Payment ki request chali gayi: seedha Home screen par jao
  onHome: () => void;
  onHistory: () => void;
  toast: (m: string) => void;
};

/// Coins kharido: balance, packs, aur "Buy" button (UPI se). Light aur dark dono.
export function CoinsScreen(p: Props) {
  const auth = useAuth();
  const [dark, setDark] = useState(false);
  const [sel, setSel] = useState(DEFAULT_PACK);
  const [paying, setPaying] = useState(false);
  const k = pal(dark);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setDark(v === '1'))
      .catch(() => {});
  }, []);

  const flip = () => {
    const n = !dark;
    setDark(n);
    AsyncStorage.setItem(KEY, n ? '1' : '0').catch(() => {});
  };

  const pack = COIN_PACKS.find((x) => x.id === sel) || COIN_PACKS[1];

  const buy = () => {
    if (!auth.user) {
      p.toast('Coins kharidne ke liye pehle login karo');
      return;
    }
    setPaying(true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: k.bg }}>
      <View style={styles.head}>
        <Pressable accessibilityLabel="Wapas" onPress={p.onBack} style={styles.ib}>
          <Ionicons name="arrow-back" size={26} color={k.text} />
        </Pressable>
        <Text style={[styles.title, { color: k.text }]}>Coins</Text>
        <Pressable accessibilityLabel="Theme badlo" onPress={flip} style={[styles.ib, { backgroundColor: k.ic }]}>
          <Ionicons name={dark ? 'sunny-outline' : 'moon-outline'} size={22} color={k.text} />
        </Pressable>
        <Pressable accessibilityLabel="Purchase History" onPress={p.onHistory} style={[styles.ib, { backgroundColor: k.ic }]}>
          <Ionicons name="time-outline" size={22} color={k.text} />
        </Pressable>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.body}
        showsHorizontalScrollIndicator={false}
        alwaysBounceHorizontal={false}
      >
        <LinearGradient
          colors={['#5b4fe8', '#3a37c9']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.cardL}>Total Coins Balance</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={styles.cardN}>
              {p.coins == null ? '...' : fmtC(p.coins)}
            </Text>
          </View>
          <Coin size={64} />
        </LinearGradient>

        <Text style={[styles.note, { color: k.sub }]}>
          Har AI jawab par 10 coins lagte hain. Neeche se pack chuno aur UPI se payment karo. Paise check hone ke baad coins aapke account me aa jate hain.
        </Text>

        <Text style={[styles.h2, { color: k.text }]}>Coin Packs</Text>
        {COIN_PACKS.map((x) => {
          const on = x.id === sel;
          return (
            <Pressable
              key={x.id}
              accessibilityLabel={fmtC(x.coins) + ' coins'}
              onPress={() => setSel(x.id)}
              style={[
                styles.pack,
                { backgroundColor: on ? k.selBg : k.card, borderColor: on ? k.sel : k.line },
              ]}
            >
              <View style={[styles.rad, { borderColor: on ? k.sel : k.sub }]}>
                {on ? <View style={[styles.radIn, { backgroundColor: k.sel }]} /> : null}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={[styles.pk, { color: k.text }]}>
                  {fmtC(x.coins) + ' Coins'}
                </Text>
                <Text numberOfLines={1} style={[styles.pm, { color: k.sub }]}>
                  {Math.floor(x.coins / 10) + ' messages'}
                </Text>
              </View>
              <Text style={[styles.pp, { color: k.text }]}>{'\u20B9' + x.price}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: k.bar, borderTopColor: k.line }]}>
        <Pressable
          accessibilityLabel="Buy"
          onPress={buy}
          style={[styles.buy, { backgroundColor: k.btn }]}
        >
          <Text style={styles.buyT} numberOfLines={1}>
            {'Buy ' + fmtC(pack.coins) + ' Coins \u00B7 \u20B9' + pack.price}
          </Text>
        </Pressable>
      </View>

      <PaySheet
        pack={paying ? pack : null}
        info={p.info}
        user={auth.user}
        profile={p.profile}
        buyFrom={p.buyFrom}
        getToken={auth.getToken}
        onClose={() => setPaying(false)}
        onHome={() => {
          setPaying(false);
          p.onHome();
        }}
        toast={p.toast}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, height: 60 },
  ib: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 22, fontWeight: '700', marginLeft: 4 },
  body: { paddingHorizontal: 20, paddingBottom: 24 },
  card: {
    borderRadius: 24,
    padding: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    overflow: 'hidden',
  },
  cardL: { color: 'rgba(255,255,255,0.8)', fontSize: 15 },
  cardN: { color: '#fff', fontSize: 42, fontWeight: '800', marginTop: 4 },
  note: { fontSize: 14.5, lineHeight: 21, marginTop: 14 },
  h2: { fontSize: 22, fontWeight: '700', marginTop: 22, marginBottom: 12 },
  pack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 2,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  rad: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radIn: { width: 12, height: 12, borderRadius: 6 },
  pk: { fontSize: 18, fontWeight: '700' },
  pm: { fontSize: 14, marginTop: 2 },
  pp: { fontSize: 20, fontWeight: '800' },
  bar: { padding: 14, paddingBottom: 18, borderTopWidth: 1 },
  buy: { height: 56, borderRadius: 99, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  buyT: { color: '#fff', fontSize: 18, fontWeight: '800' },
});
