import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PINK } from '../theme';

export function HeroDots({ count, active }: { count: number; active: number }) {
  return (
    <View style={styles.dots}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={[styles.dot, i === active && styles.active]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
    marginTop: 8,
    marginBottom: 2,
  },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#3a2f48' },
  active: { width: 18, borderRadius: 3, backgroundColor: PINK },
});
