import React from 'react';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OFFLINE_ART, OFFLINE_ART_RATIO, OFFLINE_BG } from '../data/offlineArt';

// Poori screen bharne wala style (naye React Native me absoluteFillObject nahi milta, isliye seedha likha hai)
const FILL = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0 };
// Agar offlineArt.ts ki aakhri lines kat gayi hon to ye pakke maan kaam aayenge
const RATIO = typeof OFFLINE_ART_RATIO === 'number' && OFFLINE_ART_RATIO > 0 ? OFFLINE_ART_RATIO : 489 / 541;
const BG = typeof OFFLINE_BG === 'string' && OFFLINE_BG ? OFFLINE_BG : '#0d0d0d';

/* Internet na hone par poori app ke upar ye screen aati hai.
   Neeche ki app band nahi hoti (chat, likha hua text sab waisa hi rehta hai),
   bas ye screen use dhak leti hai. Net wapas aate hi ye apne aap hat jati hai. */
export function OfflineScreen() {
  const { width: W } = useWindowDimensions();
  const ins = useSafeAreaInsets();
  const artW = Math.round(Math.min(W * 0.72, 340));
  const artH = Math.round(artW * RATIO);

  return (
    <View style={[styles.root, { backgroundColor: BG }]}>
      <View style={styles.mid}>
        <Image
          source={{ uri: OFFLINE_ART }}
          resizeMode="contain"
          style={{ width: artW, height: artH }}
        />
        <Text style={styles.title}>You're Offline</Text>
        <Text style={styles.sub}>
          No internet connection. Please check your network settings and try again.
        </Text>
      </View>

      <View style={[styles.bar, { paddingBottom: 14 + ins.bottom }]}>
        <View style={styles.dot} />
        <Text style={styles.barB}>You're offline</Text>
        <Text style={styles.barT} numberOfLines={1}>
          Check your internet connection
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...FILL,
    zIndex: 9999,
    elevation: 9999,
  },
  mid: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingTop: 24,
  },
  title: {
    marginTop: 44,
    color: '#f2f2f2',
    fontSize: 24,
    fontWeight: '600',
    textAlign: 'center',
  },
  sub: {
    marginTop: 12,
    color: '#6b6b6b',
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
    maxWidth: 300,
  },
  bar: {
    backgroundColor: '#ee4e38',
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 14,
    paddingHorizontal: 16,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ffffff', marginRight: 12 },
  barB: { color: '#ffffff', fontSize: 16, fontWeight: '700', marginRight: 8 },
  barT: { flexShrink: 1, color: 'rgba(255,255,255,0.88)', fontSize: 13 },
});
