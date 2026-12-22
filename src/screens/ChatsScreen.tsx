import React, { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { Header } from '../components/Chrome';
import { Cover } from '../components/Cover';
import { ChatMap, chatRows, fmtChatDate, previewOf } from '../data/chats';
import { CONFIG } from '../config';
import { PINK, useColors } from '../theme';
import type { Story } from '../types';

type Props = {
  stories: Story[];
  chats: ChatMap;
  coins: number;
  unread: Record<string, number>;
  /// Neeche kheencho to taaza karo (Home jaisa)
  refreshing: boolean;
  onRefresh: () => void;
  onOpen: (s: Story) => void;
  onCoins: () => void;
  onProfile: () => void;
};

/// "Aapki chats": rangin cards ek ke upar ek (sabse nayi chat sabse neeche, "Reply karo" ke saath).
export function ChatsScreen(p: Props) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const list = chatRows(p.stories, p.chats, q);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header
        appName={CONFIG.appName}
        coins={p.coins}
        showSearch={false}
        onSearch={() => {}}
        onCoins={p.onCoins}
        onProfile={p.onProfile}
      />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={p.refreshing} onRefresh={p.onRefresh} tintColor={PINK} />
        }
      >
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: c.text }]}>Aapki chats</Text>
          <Pressable
            accessibilityLabel="Search"
            onPress={() => setOpen(!open)}
            style={[styles.iconCirc, { backgroundColor: c.surface }]}
          >
            <Ionicons name="search" size={20} color="#cfc4dc" />
          </Pressable>
        </View>
        {open || q ? (
          <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Ionicons name="search" size={22} color={c.muted} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Search conversations"
              placeholderTextColor={c.muted}
              autoCorrect={false}
              style={[styles.input, { color: c.text }]}
            />
          </View>
        ) : null}

        {list.length ? (
          <View style={{ paddingBottom: 24 }}>
            {list.map((s, i) => {
              const chat = p.chats[s.id];
              const un = p.unread[s.id] || 0;
              const isLast = i === list.length - 1;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => p.onOpen(s)}
                  style={[styles.shadow, i > 0 && { marginTop: -86 }]}
                >
                  <LinearGradient
                    colors={[s.c1, s.c2]}
                    start={{ x: 0.34, y: 0 }}
                    end={{ x: 0.66, y: 1 }}
                    style={styles.cc}
                  >
                    <Cover
                      story={s}
                      kind="avatar"
                      symStyle="avatar"
                      style={styles.av}
                    />
                    <View style={styles.meta}>
                      <Text numberOfLines={1} style={styles.cct}>
                        {s.title}
                      </Text>
                      <Text numberOfLines={1} style={styles.ccp}>
                        {previewOf(chat)}
                      </Text>
                    </View>
                    <Text style={styles.ccd}>{fmtChatDate(chat.updated)}</Text>
                    {un > 0 ? (
                      <View style={styles.ubadge}>
                        <Text style={styles.ubadgeT}>{un > 99 ? '99+' : un}</Text>
                      </View>
                    ) : null}
                    {isLast ? (
                      <View style={styles.reply}>
                        <Text style={styles.replyT}>Reply karo</Text>
                      </View>
                    ) : null}
                  </LinearGradient>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Text style={[styles.empty, { color: c.muted }]}>
            {q
              ? 'Is naam ki koi chat nahi mili.'
              : 'Abhi koi chat nahi. Home se koi kahani chuno aur Chat shuru karo.'}
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingBottom: 110, flexGrow: 1 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 14,
  },
  title: { fontSize: 30, fontWeight: '700' },
  iconCirc: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  input: { flex: 1, height: 48, fontSize: 17 },
  empty: { fontSize: 15, paddingVertical: 6 },
  shadow: {
    borderRadius: 28,
    shadowColor: '#000',
    shadowOpacity: 0.38,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -6 },
    elevation: 6,
  },
  cc: {
    height: 168,
    borderRadius: 28,
    paddingVertical: 16,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    overflow: 'hidden',
  },
  av: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 3,
    borderColor: '#fff',
  },
  meta: { flex: 1, minWidth: 0, gap: 3, paddingTop: 2 },
  cct: { fontSize: 20, fontWeight: '700', color: '#fff' },
  ccp: { fontSize: 15, color: 'rgba(255,255,255,0.88)' },
  ccd: { fontSize: 13, color: 'rgba(255,255,255,0.85)', paddingTop: 4 },
  ubadge: {
    position: 'absolute',
    right: 18,
    top: 44,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 7,
    borderRadius: 12,
    backgroundColor: '#e5232d',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ubadgeT: { color: '#fff', fontSize: 14, fontWeight: '700' },
  reply: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 22,
    height: 46,
    borderRadius: 99,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  replyT: { color: '#2a0f2a', fontWeight: '700', fontSize: 16 },
});
