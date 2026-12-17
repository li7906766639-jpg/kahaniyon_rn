import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, useWindowDimensions, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/* Loading screen: app kholte hi (login aur profile padhte waqt) khali dibbe dikhte hain jin par
   halki chamak (shimmer) ghoomti hai. Rang tasveer se milaye hain. */

const BG = '#0d0d0d';
const BLOCK = '#1a1a1a';

type BlockProps = {
  w: number;
  h: number;
  r: number;
  anim: Animated.Value;
  style?: ViewStyle;
};

/// Ek khali dibba, jis par chamak ghoomti hai
function Block({ w, h, r, anim, style }: BlockProps) {
  const hl = Math.max(60, Math.round(w * 0.6));
  const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [-hl, w] });
  return (
    <View
      style={[
        { width: w, height: h, borderRadius: r, backgroundColor: BLOCK, overflow: 'hidden' },
        style,
      ]}
    >
      <Animated.View
        style={{ position: 'absolute', top: 0, bottom: 0, width: hl, transform: [{ translateX: tx }] }}
      >
        <LinearGradient
          colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ flex: 1 }}
        />
      </Animated.View>
    </View>
  );
}

export function SkeletonScreen() {
  const { width: W } = useWindowDimensions();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(anim, {
        toValue: 1,
        duration: 1300,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [anim]);

  const inner = W - 20;
  const heroH = Math.round(inner * 1.036);
  const cardW = Math.round(inner * 0.38);
  const cardH = Math.round(cardW * 1.275);

  return (
    <View style={{ flex: 1, backgroundColor: BG, overflow: 'hidden' }}>
      {/* upar ki patti (tabs): chauthi aadhi kati hui */}
      <View style={{ marginHorizontal: 10, marginTop: 4, flexDirection: 'row', overflow: 'hidden' }}>
        {[0, 1, 2, 3].map((i) => (
          <Block key={i} w={82} h={42} r={17} anim={anim} style={{ marginRight: 12 }} />
        ))}
      </View>

      {/* bada card */}
      <Block w={inner} h={heroH} r={16} anim={anim} style={{ marginHorizontal: 10, marginTop: 11 }} />

      {/* chhota heading */}
      <Block w={102} h={23} r={4} anim={anim} style={{ marginLeft: 10, marginTop: 23 }} />

      {/* neeche ke card: teesra screen ke kinare se kata hua */}
      <View style={{ flexDirection: 'row', paddingLeft: 10, marginTop: 14 }}>
        {[0, 1, 2].map((i) => (
          <Block key={i} w={cardW} h={cardH} r={16} anim={anim} style={{ marginRight: 12 }} />
        ))}
      </View>
    </View>
  );
}
