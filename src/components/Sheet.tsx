import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useColors } from '../theme';

// Poori screen bharne wala style (naye React Native me absoluteFillObject nahi milta, isliye seedha likha hai)
const FILL = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0 };

/// Neeche se upar aane wali sheet (Guide, Report, haan/na wale sawal).
export function Sheet({
  visible,
  onClose,
  title,
  text,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  text?: string;
  children?: React.ReactNode;
}) {
  const c = useColors();
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.back} onPress={onClose} accessibilityLabel="Band karo" />
        <View style={[styles.body, { backgroundColor: c.bar, borderTopColor: c.line }]}>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            <Text style={[styles.h2, { color: c.text }]}>{title}</Text>
            {text ? <Text style={[styles.p, { color: c.muted }]}>{text}</Text> : null}
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function SheetButton({
  label,
  onPress,
  kind,
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  /// true ho to label ki jagah gol-gol ghumne wala dikhta hai (aur button dabta nahi)
  loading?: boolean;
}) {
  const c = useColors();
  const bg = kind === 'danger' ? '#e5322d' : kind === 'ghost' ? c.surface2 : '#ff4d8d';
  const fg = kind === 'ghost' ? c.text : kind === 'danger' ? '#fff' : '#1a0b12';
  return (
    <Pressable
      accessibilityLabel={label}
      disabled={disabled || loading}
      onPress={onPress}
      style={[styles.btn, { backgroundColor: bg, opacity: disabled && !loading ? 0.6 : 1 }]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.btnT, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  back: { ...FILL, backgroundColor: 'rgba(0,0,0,0.6)' },
  body: {
    maxHeight: '92%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
  },
  h2: { fontSize: 22, fontWeight: '700', marginBottom: 4 },
  p: { fontSize: 14.5, lineHeight: 21, marginBottom: 14 },
  btn: {
    height: 50,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  btnT: { fontSize: 16.5, fontWeight: '700' },
});
