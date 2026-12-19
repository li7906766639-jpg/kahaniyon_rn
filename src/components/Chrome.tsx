import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DISPLAY_FONT, PINK, useColors } from '../theme';

/// Sunehra "k" coin.
export function Coin({ size }: { size: number }) {
  return (
    <LinearGradient
      colors={['#fff0a0', '#f7b500', '#c27400']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: '#5a3300',
          fontWeight: '800',
          fontSize: Math.round(size * 0.55),
          lineHeight: Math.round(size * 0.65),
        }}
      >
        k
      </Text>
    </LinearGradient>
  );
}

/// Upar ki bar: logo, search, coins, profile.
/// Har phone par fit: naam lamba ya coins zyada hon to naam chhota ho jata hai, dibbe kabhi bahar nahi jate.
export function Header({
  appName,
  coins,
  showSearch,
  onSearch,
  onCoins,
  onProfile,
}: {
  appName: string;
  coins: number;
  showSearch: boolean;
  onSearch: () => void;
  onCoins: () => void;
  onProfile: () => void;
}) {
  const c = useColors();
  const { width: W } = useWindowDimensions();

  // Chhote phone par dibbe thode chhote
  const compact = W < 400;
  const ic = compact ? 32 : 36; // search ka gol
  const av = compact ? 36 : 40; // profile ka gol
  const coinSz = compact ? 24 : 28;
  const chipH = compact ? 34 : 38;
  const valFs = compact ? 15 : 16;
  const gap = compact ? 8 : 10;
  const padX = compact ? 16 : 20;

  // Daayein taraf ke dibbon ki lagbhag chaudai, aur bacha hua jagah logo ke liye
  const coinTxt = String(coins);
  const chipW = 4 + coinSz + 6 + coinTxt.length * (valFs * 0.58) + 10 + 2;
  const rightW = (showSearch ? ic + gap : 0) + chipW + gap + av;
  const avail = W - padX * 2 - rightW - 10;
  const chars = Math.max(1, appName.length + (showSearch ? 1 : 0));
  const fs = Math.max(18, Math.min(34, Math.floor(avail / (chars * 0.56))));

  return (
    <View style={[styles.top, { paddingHorizontal: padX }]}>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={[
          styles.logo,
          {
            color: c.text,
            fontSize: fs,
            lineHeight: fs + 10,
            flex: 1,
            minWidth: 0,
            marginRight: 10,
          },
        ]}
      >
        {appName}
        {showSearch ? <Text style={{ color: PINK }}>.</Text> : null}
      </Text>
      <View style={[styles.right, { gap }]}>
        {showSearch ? (
          <Pressable
            accessibilityLabel="Search"
            onPress={onSearch}
            style={[
              styles.iconCirc,
              { width: ic, height: ic, borderRadius: ic / 2, backgroundColor: c.surface },
            ]}
          >
            <Ionicons name="search" size={20} color="#cfc4dc" />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityLabel="Coins"
          onPress={onCoins}
          style={[
            styles.coinChip,
            {
              height: chipH,
              paddingLeft: 4,
              paddingRight: compact ? 10 : 13,
              gap: compact ? 6 : 7,
              backgroundColor: c.surface,
              borderColor: c.line,
            },
          ]}
        >
          <Coin size={coinSz} />
          <Text style={[styles.coinVal, { color: c.text, fontSize: valFs }]}>{coinTxt}</Text>
        </Pressable>
        <Pressable
          accessibilityLabel="Profile"
          onPress={onProfile}
          style={[
            styles.avatarBtn,
            { width: av, height: av, borderRadius: av / 2, borderColor: c.gold },
          ]}
        >
          <Ionicons name="person" size={20} color={c.gold} />
        </Pressable>
      </View>
    </View>
  );
}

/// For you / New / Top 10 / Story / genres wali gol tabs.
export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: { key: string; label: string }[];
  active: string;
  onChange: (key: string) => void;
}) {
  const c = useColors();
  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsRow}
      >
        {tabs.map((t) => {
          const on = t.key === active;
          return (
            <Pressable
              key={t.key}
              onPress={() => onChange(t.key)}
              style={[
                styles.tab,
                { backgroundColor: on ? PINK : c.surface },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: on ? '#1a0b12' : '#cfc4dc' },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export type NavKey = 'home' | 'search' | 'chats';

const ITEMS: {
  key: NavKey;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}[] = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'search', label: 'Search', icon: 'search' },
  { key: 'chats', label: 'Chats', icon: 'chatbubble' },
];

/// Neeche tairta hua gol menu (Home / Search / Chats).
export function BottomNav({
  active,
  unread,
  onPress,
}: {
  active: NavKey;
  unread: number;
  onPress: (k: NavKey) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.nav, { bottom: 12 + insets.bottom }]}>
      {ITEMS.map((it) => {
        const on = it.key === active;
        return (
          <Pressable
            key={it.key}
            accessibilityLabel={it.label}
            onPress={() => onPress(it.key)}
            style={[styles.navBtn, on && { backgroundColor: PINK }]}
          >
            <Ionicons name={it.icon} size={20} color={on ? '#1a0b12' : '#cfc4dc'} />
            {on ? <Text style={styles.navLabel}>{it.label}</Text> : null}
            {it.key === 'chats' && unread > 0 ? (
              <View style={styles.nbadge}>
                <Text style={styles.nbadgeText}>{unread > 99 ? '99+' : unread}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    paddingBottom: 8,
  },
  logo: { fontFamily: DISPLAY_FONT, letterSpacing: 0.5 },
  right: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  iconCirc: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 99,
    borderWidth: 1,
  },
  coinVal: { fontWeight: '700' },
  avatarBtn: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsRow: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
    gap: 8,
  },
  tab: { paddingHorizontal: 15, paddingVertical: 7, borderRadius: 99 },
  tabText: { fontSize: 14, fontWeight: '600' },
  nav: {
    position: 'absolute',
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 7,
    paddingHorizontal: 8,
    backgroundColor: '#1a1522',
    borderWidth: 1,
    borderColor: '#2e2540',
    borderRadius: 99,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 99,
  },
  navLabel: { color: '#1a0b12', fontSize: 14, fontWeight: '700' },
  nbadge: {
    position: 'absolute',
    top: 3,
    right: 6,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: '#e5232d',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nbadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
});
