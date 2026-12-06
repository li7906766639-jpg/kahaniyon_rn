import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Header } from '../components/Chrome';
import { ListRow } from '../components/StoryCards';
import { CONFIG } from '../config';
import { searchStories } from '../data/stories';
import { useColors } from '../theme';
import type { Story } from '../types';

type Props = {
  stories: Story[];
  coins: number;
  onOpen: (s: Story) => void;
  onCoins: () => void;
  onProfile: () => void;
};

/// Search screen: kahani ka naam, genre ya character likho.
export function SearchScreen(p: Props) {
  const c = useColors();
  const [q, setQ] = useState('');
  const list = searchStories(p.stories, q);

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
      >
        <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.line }]}>
          <Ionicons name="search" size={22} color={c.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Kahani ya genre dhundo"
            placeholderTextColor={c.muted}
            autoCorrect={false}
            style={[styles.input, { color: c.text }]}
          />
        </View>
        {list.length ? (
          list.map((s) => <ListRow key={s.id} story={s} onOpen={p.onOpen} />)
        ) : (
          <Text style={[styles.empty, { color: c.muted }]}>
            Kuch nahi mila. Koi aur naam ya genre try karo, jaise "romance" ya "suspense".
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingBottom: 110 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  input: { flex: 1, height: 48, fontSize: 17 },
  empty: { fontSize: 15, paddingVertical: 6 },
});
