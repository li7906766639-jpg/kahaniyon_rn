import React from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';

import { PINK } from '../theme';

/// Thodi der ke liye gol-gol ghumne wala (spinner), peeche ki screen dhundhli.
/// Is dauran back dabane ya kahin tap karne se kuch nahi hota.
export function BusyOverlay({ visible, text }: { visible: boolean; text?: string }) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {}}
    >
      <View style={styles.bg}>
        <View style={styles.box}>
          <ActivityIndicator size="large" color={PINK} />
          {text ? <Text style={styles.t}>{text}</Text> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  box: {
    backgroundColor: '#17171c',
    borderRadius: 22,
    paddingVertical: 26,
    paddingHorizontal: 32,
    alignItems: 'center',
    gap: 16,
    minWidth: 150,
    maxWidth: 300,
  },
  t: { color: '#f5f2ee', fontSize: 15, textAlign: 'center', lineHeight: 21 },
});
