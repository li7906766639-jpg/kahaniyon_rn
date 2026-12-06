import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Cover, CoverTitle, hasImage } from '../components/Cover';
import { useColors } from '../theme';
import type { Story } from '../types';

/// Kahani kholne par ye screen aati hai. Asli chat screen agle step me banegi.
export function StoryScreen({ story, onBack }: { story: Story; onBack: () => void }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={styles.bar}>
        <Pressable accessibilityLabel="Wapas" onPress={onBack} style={styles.back}>
          <Ionicons name="arrow-back" size={26} color={c.text} />
        </Pressable>
        <Text numberOfLines={1} style={[styles.barT, { color: c.text }]}>
          {story.title}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Cover story={story} style={styles.cover}>
          {!hasImage(story) && (
            <CoverTitle story={story} titleSize={44} subSize={16} stacked />
          )}
        </Cover>
        <Text style={[styles.genre, { color: c.gold }]}>{story.genre}</Text>
        <Text style={[styles.hero, { color: c.muted }]}>Character: {story.hero}</Text>
        {story.about ? (
          <Text style={[styles.about, { color: c.text }]}>{story.about}</Text>
        ) : null}
        <View style={[styles.note, { backgroundColor: c.surface, borderColor: c.line }]}>
          <Text style={[styles.noteT, { color: c.muted }]}>
            Chat screen agle step me banegi. Abhi ye sirf kahani ka page hai.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 56 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  barT: { flex: 1, fontSize: 18, fontWeight: '700' },
  body: { padding: 20, paddingBottom: 40 },
  cover: { height: 360, borderRadius: 26, padding: 18 },
  genre: { marginTop: 16, fontSize: 14, fontWeight: '600' },
  hero: { marginTop: 4, fontSize: 14 },
  about: { marginTop: 14, fontSize: 16, lineHeight: 23 },
  note: { marginTop: 24, padding: 14, borderRadius: 14, borderWidth: 1 },
  noteT: { fontSize: 14, lineHeight: 20 },
});
