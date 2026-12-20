import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

import { DISPLAY_FONT } from '../theme';

// Poori screen bharne wala style (naye React Native me absoluteFill nahi milta, isliye seedha likha hai)
const FILL = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0 };

/* Splash photo (index.html ke runSplash jaisi):
   - Photo aur app ka naam EK SAATH, turant dikhte hain (dheere-dheere khulne wala asar nahi).
   - Jab tak photo taiyar nahi hoti, ye screen dikhti hi nahi (tab tak phone ka pehla parda rukta hai),
     isliye kaali screen ya adhoori photo kabhi nahi dikhti.
   - ms second tak dikhti hai, phir halke se gayab ho jati hai. */
export function SplashPhotoScreen({
  photo,
  name,
  ms,
  onReady,
  onDone,
}: {
  photo: string;
  name: string;
  ms: number;
  /// Photo taiyar ho gayi (ab phone ka pehla parda hata sakte hain)
  onReady: () => void;
  /// Splash khatam
  onDone: () => void;
}) {
  const op = useRef(new Animated.Value(0)).current; // photo aane tak dikhta nahi
  const started = useRef(false);
  const timer = useRef<any>(null);

  const begin = () => {
    if (started.current) return;
    started.current = true;
    op.setValue(1); // photo aur naam ek saath, turant
    onReady();
    timer.current = setTimeout(() => {
      Animated.timing(op, {
        toValue: 0,
        duration: 350,
        useNativeDriver: Platform.OS !== 'web',
      }).start(() => onDone());
    }, Math.max(0, ms - 350));
  };

  const fail = () => {
    if (started.current) return;
    started.current = true;
    onReady();
    onDone();
  };

  useEffect(() => {
    // Photo 1.5 second me bhi na khule to jaisi hai waisi dikha do
    const safety = setTimeout(begin, 1500);
    return () => {
      clearTimeout(safety);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Animated.View style={[styles.root, { opacity: op }]}>
      <ExpoImage
        source={{ uri: photo }}
        contentFit="cover"
        transition={0}
        onLoad={begin}
        onError={fail}
        style={FILL}
      />
      <LinearGradient
        colors={['rgba(70,34,38,0.82)', 'rgba(70,34,38,0.42)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.32)']}
        locations={[0, 0.36, 0.62, 1]}
        style={FILL}
      />
      <Text style={styles.logo}>{name}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...FILL,
    backgroundColor: '#0d0d0d',
    zIndex: 9000,
    elevation: 9000,
  },
  logo: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '16%',
    textAlign: 'center',
    fontFamily: DISPLAY_FONT,
    fontSize: 56,
    lineHeight: 62,
    color: '#f3f3f5',
    letterSpacing: 0.5,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 16,
  },
});
