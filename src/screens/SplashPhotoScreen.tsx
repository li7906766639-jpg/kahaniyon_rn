import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

import { DISPLAY_FONT } from '../theme';

// Poori screen bharne wala style (naye React Native me absoluteFill nahi milta, isliye seedha likha hai)
const FILL = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0 };

/* Splash photo (index.html ke runSplash jaisi): poori screen photo, upar app ka naam,
   thodi der (ms) tak dikhti hai, phir halke se gayab ho jati hai. */
export function SplashPhotoScreen({
  photo,
  name,
  ms,
  onDone,
}: {
  photo: string;
  name: string;
  ms: number;
  onDone: () => void;
}) {
  const op = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const t = setTimeout(() => {
      Animated.timing(op, {
        toValue: 0,
        duration: 350,
        useNativeDriver: Platform.OS !== 'web',
      }).start(() => onDone());
    }, Math.max(0, ms - 350));
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Animated.View style={[styles.root, { opacity: op }]}>
      <ExpoImage
        source={{ uri: photo }}
        contentFit="cover"
        transition={450}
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
    top: '26%',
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
