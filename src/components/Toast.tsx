import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

/// Neeche ek chhota sa message (kuch der me gayab ho jata hai).
export function Toast({ message }: { message: string }) {
  if (!message) return null;
  return (
    <View pointerEvents="none" style={styles.wrap}>
      <View style={styles.box}>
        <Text style={styles.text}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 96,
    alignItems: 'center',
    zIndex: 50,
  },
  box: {
    maxWidth: 460,
    backgroundColor: '#2b2b31',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#3a3a42',
  },
  text: { color: '#f5f2ee', fontSize: 15, lineHeight: 21, textAlign: 'center' },
});
