import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Sheet, SheetButton } from '../components/Sheet';
import type { AppInfo } from '../data/appInfo';
import { waLink } from '../data/links';
import type { Profile } from '../data/profile';
import { useAuth } from '../fb/AuthContext';
import { lookupCreatedAt } from '../fb/rest';
import { useColors } from '../theme';

const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtJoined = (ms: number): string => {
  if (!(ms > 0)) return '-';
  const d = new Date(ms);
  return d.getDate() + ' ' + MN[d.getMonth()] + ' ' + d.getFullYear();
};

/// Account setting: aapki jaankari, support, aur "Erase All Data".
export function AccountScreen({
  profile,
  info,
  onBack,
  onErase,
}: {
  profile: Profile;
  info: AppInfo;
  onBack: () => void;
  onErase: () => void;
}) {
  const c = useColors();
  const auth = useAuth();
  const [joined, setJoined] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const user = auth.user;
  const wa = waLink(info.whatsapp);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const tok = await auth.getToken();
        if (tok) {
          const t = await lookupCreatedAt(tok);
          if (alive) setJoined(t);
        }
      } catch (e) {
        // "Joined" khaali dikhega
      }
    })();
    return () => {
      alive = false;
    };
  }, [user ? user.uid : '']); // eslint-disable-line react-hooks/exhaustive-deps

  const rows: [string, string][] = [
    ['Phone', profile.phone || '-'],
    ['Email', user ? user.email : '-'],
    ['User ID', user ? user.uid : '-'],
    ['Joined', fmtJoined(joined)],
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={styles.head}>
        <Pressable accessibilityLabel="Wapas" onPress={onBack} style={styles.back}>
          <Ionicons name="arrow-back" size={26} color={c.text} />
        </Pressable>
        <Text style={[styles.title, { color: c.text }]}>Account setting</Text>
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.body}
        showsHorizontalScrollIndicator={false}
        alwaysBounceHorizontal={false}
      >
        <Text style={[styles.sec, { color: c.muted }]}>Aapki jaankari</Text>
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
          {rows.map(([l, v], i) => (
            <View key={l} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}>
              <Text style={[styles.rl, { color: c.muted }]}>{l}</Text>
              <Text style={[styles.rv, { color: c.text }]}>{v}</Text>
            </View>
          ))}
        </View>

        {info.supportEmail || wa ? (
          <>
            <Text style={[styles.sec, { color: c.muted }]}>Support</Text>
            <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
              {info.supportEmail ? (
                <Pressable
                  onPress={() => Linking.openURL('mailto:' + info.supportEmail).catch(() => {})}
                  style={styles.row}
                >
                  <Text style={[styles.rl, { color: c.muted }]}>Email</Text>
                  <Text style={[styles.rv, { color: c.text }]}>{info.supportEmail}</Text>
                </Pressable>
              ) : null}
              {wa ? (
                <Pressable
                  onPress={() => Linking.openURL(wa).catch(() => {})}
                  style={[styles.row, info.supportEmail ? { borderTopWidth: 1, borderTopColor: c.line } : null]}
                >
                  <Text style={[styles.rl, { color: c.muted }]}>WhatsApp</Text>
                  <Text style={[styles.rv, { color: c.text }]}>Chat kholo</Text>
                </Pressable>
              ) : null}
            </View>
          </>
        ) : null}

        <Text style={[styles.sec, { color: c.muted }]}>Actions</Text>
        <Pressable
          accessibilityLabel="Erase All Data"
          onPress={() => setConfirm(true)}
          style={[styles.danger]}
        >
          <Ionicons name="trash-outline" size={22} color="#ff6b5e" />
          <Text style={styles.dangerT}>Erase All Data</Text>
        </Pressable>
      </ScrollView>

      <Sheet
        visible={confirm}
        onClose={() => setConfirm(false)}
        title="Erase All Data"
        text="Is phone par saved aapki saari chats aur profile hat jayegi, aur aap logout ho jaoge. Aage badhein?"
      >
        <SheetButton
          label="Haan, sab hatao"
          kind="danger"
          onPress={() => {
            setConfirm(false);
            onErase();
          }}
        />
        <SheetButton label="Cancel" kind="ghost" onPress={() => setConfirm(false)} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 58 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 21, fontWeight: '700' },
  body: { paddingHorizontal: 20, paddingBottom: 40 },
  sec: { fontSize: 14, fontWeight: '600', marginTop: 20, marginBottom: 10 },
  card: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingVertical: 14, paddingHorizontal: 16 },
  rl: { fontSize: 15 },
  rv: { flexShrink: 1, fontSize: 15.5, fontWeight: '600', textAlign: 'right' },
  danger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,107,94,0.4)',
    backgroundColor: '#1d1111',
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  dangerT: { color: '#ff6b5e', fontSize: 16.5, fontWeight: '700' },
});
