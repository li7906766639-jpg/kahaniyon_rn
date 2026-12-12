import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';

import { DISPLAY_FONT } from '../theme';
import type { Story } from '../types';

type El =
  | { t: 'path'; d: string }
  | { t: 'circle'; cx: number; cy: number; r: number };

/// Kahani ke cover par halka nishaan (index.html ke SYM jaisa).
const SYM: Record<string, El[]> = {
  crown: [
    { t: 'path', d: 'M14 72 20 34 38 54 50 24 62 54 80 34 86 72Z' },
    { t: 'path', d: 'M14 82H86' },
  ],
  arch: [
    { t: 'path', d: 'M24 90V46a26 26 0 0 1 52 0v44Z' },
    { t: 'path', d: 'M38 90V52a12 12 0 0 1 24 0v38' },
    { t: 'path', d: 'M50 10v10' },
  ],
  paper: [
    { t: 'path', d: 'M27 12h46v76H27Z' },
    { t: 'path', d: 'M37 32h26M37 45h26M37 58h26M37 71h14' },
  ],
  eye: [
    { t: 'path', d: 'M8 50Q50 12 92 50Q50 88 8 50Z' },
    { t: 'circle', cx: 50, cy: 50, r: 12 },
  ],
  pin: [
    { t: 'path', d: 'M50 90C18 62 14 40 30 28c10-7 20 0 20 8 0-8 10-15 20-8 16 12 12 34-20 62Z' },
  ],
};

export function rgba(hex: string, a: number): string {
  let h = String(hex || '').replace('#', '');
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  if (h.length !== 6) return 'rgba(0,0,0,' + a + ')';
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export const hasImage = (s: Story): boolean =>
  !!((s.images && s.images[0]) || s.avatar);

export function coverImage(s: Story, kind?: 'avatar'): string {
  const first = s.images && s.images.length ? s.images[0] : '';
  return kind === 'avatar' ? s.avatar || first : first || s.avatar;
}

type Props = {
  story: Story;
  kind?: 'avatar';
  style?: StyleProp<ViewStyle>;
  /// 'avatar' = gol chhote cover ke liye bada nishaan
  symStyle?: 'cover' | 'avatar';
  children?: React.ReactNode;
};

/// Kahani ka cover: photo ho to photo, nahi to rang + nishaan.
export function Cover({ story, kind, style, symStyle, children }: Props) {
  const img = coverImage(story, kind);
  const sym = SYM[story.sym] || SYM.pin;
  const big = symStyle === 'avatar';

  return (
    <View style={[styles.base, style]}>
      {/* rang + nishaan hamesha neeche rehta hai: photo aane tak khali jagah nahi dikhti */}
      <LinearGradient
        colors={[story.c1, story.c2]}
        start={{ x: 0.37, y: 0 }}
        end={{ x: 0.63, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[rgba(story.glow, 0.38), 'rgba(0,0,0,0)']}
        start={{ x: 1, y: 0 }}
        end={{ x: 0.35, y: 0.6 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="none"
        style={[styles.sym, big ? styles.symBig : styles.symSmall]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          {sym.map((e, i) =>
            e.t === 'path' ? (
              <Path
                key={i}
                d={e.d}
                fill="none"
                stroke={story.glow}
                strokeWidth={2.4}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : (
              <Circle
                key={i}
                cx={e.cx}
                cy={e.cy}
                r={e.r}
                fill="none"
                stroke={story.glow}
                strokeWidth={2.4}
              />
            ),
          )}
        </Svg>
      </View>
      {img ? (
        <>
          {/* photo ek baar download hoke phone me save ho jati hai, phir turant dikhti hai */}
          <ExpoImage
            source={{ uri: img }}
            cachePolicy="memory-disk"
            contentFit="cover"
            transition={150}
            recyclingKey={img}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.6)']}
            style={StyleSheet.absoluteFill}
          />
        </>
      ) : null}
      {children}
    </View>
  );
}

/// Cover ke andar kahani ka naam (sunehri) aur neeche chhota sub-title.
export function CoverTitle({
  story,
  titleSize,
  subSize,
  stacked,
}: {
  story: Story;
  titleSize: number;
  subSize: number;
  /// true = naam aur sub upar saath me (hero), false = sub neeche (cards)
  stacked?: boolean;
}) {
  return (
    <View style={stacked ? undefined : styles.titleBox}>
      <Text
        style={{
          fontFamily: DISPLAY_FONT,
          color: '#e7c26b',
          fontSize: titleSize,
          lineHeight: Math.round(titleSize * 1.04),
        }}
      >
        {story.title}
      </Text>
      <Text
        numberOfLines={stacked ? 3 : 2}
        style={{
          color: 'rgba(255,255,255,0.8)',
          fontSize: subSize,
          marginTop: stacked ? 10 : 0,
          maxWidth: stacked ? 272 : undefined,
        }}
      >
        {story.sub}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { overflow: 'hidden', backgroundColor: '#000' },
  sym: { position: 'absolute', aspectRatio: 1, zIndex: 0 },
  symSmall: { width: '78%', left: '11%', top: '22%', opacity: 0.22 },
  symBig: { width: '70%', left: '15%', top: '15%', opacity: 0.5 },
  titleBox: { flex: 1, justifyContent: 'space-between' },
});
