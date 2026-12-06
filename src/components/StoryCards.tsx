import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { fmtN } from '../data/stories';
import { DISPLAY_FONT, GCOLOR, PINK, useColors } from '../theme';
import type { Story } from '../types';
import { Cover, CoverTitle, hasImage } from './Cover';

type Open = (s: Story) => void;

/// Cover par neeche-daayen kitni chats hain.
function CountBadge({ n }: { n: number }) {
  return (
    <View style={styles.cnt}>
      <Ionicons name="chatbubble" size={11} color="#fff" />
      <Text style={styles.cntText}>{fmtN(n)}</Text>
    </View>
  );
}

/// Home ka bada carousel card (New release wali kahani).
export function HeroSlide({
  story,
  width,
  pop,
  hasChat,
  onOpen,
}: {
  story: Story;
  width: number;
  pop: number;
  hasChat: boolean;
  onOpen: Open;
}) {
  const titleSize = Math.min(58, Math.max(38, width * 0.125));
  return (
    <View style={{ width, paddingTop: 26 }}>
      <View style={[styles.peek1]} />
      <View style={[styles.peek2]} />
      <Pressable onPress={() => onOpen(story)}>
        <Cover story={story} style={styles.hero}>
          {!hasImage(story) && (
            <CoverTitle story={story} titleSize={titleSize} subSize={17} stacked />
          )}
          <View style={{ flex: 1 }} />
          <Text style={styles.heroT} numberOfLines={2}>
            {story.title}
          </Text>
          {story.sub ? (
            <Text style={styles.heroS} numberOfLines={2}>
              {story.sub}
            </Text>
          ) : null}
          <View style={styles.hrow}>
            <View style={styles.start}>
              <Text style={styles.startText}>
                {hasChat ? 'CONTINUE CHAT' : 'START CHAT'} →
              </Text>
            </View>
            {pop > 0 ? <Text style={styles.hcnt}>{fmtN(pop)} chats</Text> : null}
          </View>
        </Cover>
      </Pressable>
    </View>
  );
}

/// "Chat jaari rakho" ka gol item.
export function RailItem({ story, onOpen }: { story: Story; onOpen: Open }) {
  const c = useColors();
  return (
    <Pressable onPress={() => onOpen(story)} style={styles.railItem}>
      <Cover
        story={story}
        kind="avatar"
        symStyle="avatar"
        style={[styles.railCover, { borderColor: c.redDim }]}
      />
      <Text numberOfLines={2} style={[styles.railText, { color: c.text }]}>
        {story.title}
      </Text>
    </Pressable>
  );
}

/// Poster jaisa card (New release rail aur grid dono me).
export function PosterCard({
  story,
  rank,
  pop,
  width,
  height,
  onOpen,
}: {
  story: Story;
  rank?: number;
  pop: number;
  width: number;
  height: number;
  onOpen: Open;
}) {
  const c = useColors();
  return (
    <Pressable onPress={() => onOpen(story)} style={{ width }}>
      <Cover story={story} style={[styles.pcover, { height }]}>
        {!hasImage(story) && <CoverTitle story={story} titleSize={22} subSize={12} />}
        {pop > 0 ? <CountBadge n={pop} /> : null}
        {rank ? <Text style={[styles.rank10, { color: c.red }]}>{rank}</Text> : null}
      </Cover>
      <Text numberOfLines={1} style={[styles.pTitle, { color: c.text }]}>
        {story.title}
      </Text>
      <Text numberOfLines={1} style={[styles.pGenre, { color: c.muted }]}>
        {story.genre}
      </Text>
    </Pressable>
  );
}

const GICON: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  romance: 'heart',
  horror: 'skull',
  crime: 'search',
  fantasy: 'sparkles',
};

/// "Popular genres" ka chhota tile.
export function GenreTile({
  id,
  label,
  onPress,
}: {
  id: string;
  label: string;
  onPress: () => void;
}) {
  const c = useColors();
  const col = GCOLOR[id] || ['#333', '#ddd'];
  return (
    <Pressable onPress={onPress} style={styles.gtile}>
      <View style={[styles.gt, { backgroundColor: col[0] }]}>
        <Ionicons name={GICON[id] || 'sparkles'} size={26} color={col[1]} />
      </View>
      <Text style={[styles.gLabel, { color: c.text }]}>{label}</Text>
    </Pressable>
  );
}

/// "Top 10 is hafte" ki ek line.
export function Top10Row({
  story,
  index,
  pop,
  onOpen,
}: {
  story: Story;
  index: number;
  pop: number;
  onOpen: Open;
}) {
  const c = useColors();
  return (
    <Pressable onPress={() => onOpen(story)} style={styles.t10}>
      <Text style={styles.t10n}>{index}</Text>
      <Cover story={story} kind="avatar" style={styles.t10p} />
      <View style={styles.t10m}>
        <Text numberOfLines={1} style={[styles.t10t, { color: c.text }]}>
          {story.title}
        </Text>
        <Text numberOfLines={1} style={[styles.t10g, { color: c.muted }]}>
          {story.genre}
          {pop > 0 ? ', ' + fmtN(pop) + ' chats' : ''}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={c.muted} />
    </Pressable>
  );
}

/// New / Top 10 tab ki lambi list ki ek line.
export function ListRow({
  story,
  rank,
  onOpen,
}: {
  story: Story;
  rank?: number;
  onOpen: Open;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => onOpen(story)}
      style={[styles.row, { borderBottomColor: c.line }]}
    >
      {rank ? (
        <Text
          style={[
            styles.rankN,
            { color: rank <= 3 ? c.gold : c.muted },
          ]}
        >
          {rank}
        </Text>
      ) : null}
      <Cover story={story} style={styles.rowCover} />
      <View style={styles.rowMeta}>
        <View style={styles.rowTitleLine}>
          <Text numberOfLines={1} style={[styles.rowT, { color: c.text }]}>
            {story.title}
          </Text>
          {story.isNew && !rank ? (
            <View style={[styles.badge, { backgroundColor: c.red }]}>
              <Text style={styles.badgeText}>Naya</Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={1} style={[styles.rowG, { color: c.gold }]}>
          {story.genre}
        </Text>
        <Text numberOfLines={2} style={[styles.rowS, { color: c.muted }]}>
          {story.sub}
        </Text>
      </View>
      <View style={[styles.pill, { backgroundColor: c.surface2 }]}>
        <Text style={[styles.pillText, { color: c.text }]}>Chat</Text>
      </View>
    </Pressable>
  );
}

/// "Story" tab ka grid card.
export function GridCard({
  story,
  width,
  onOpen,
}: {
  story: Story;
  width: number;
  onOpen: Open;
}) {
  const c = useColors();
  return (
    <Pressable onPress={() => onOpen(story)} style={{ width }}>
      <Cover
        story={story}
        style={[styles.gridCover, { height: Math.round((width * 4) / 3) }]}
      >
        {!hasImage(story) && <CoverTitle story={story} titleSize={24} subSize={12.5} />}
      </Cover>
      <Text numberOfLines={1} style={[styles.gridT, { color: c.text }]}>
        {story.title}
      </Text>
      <Text numberOfLines={1} style={[styles.gridG, { color: c.muted }]}>
        {story.genre}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // hero
  peek1: {
    position: 'absolute',
    top: 0,
    left: 28,
    right: 28,
    height: 300,
    borderRadius: 26,
    backgroundColor: '#24102a',
  },
  peek2: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    height: 300,
    borderRadius: 26,
    backgroundColor: '#3b1634',
  },
  hero: { height: 330, borderRadius: 26, padding: 16 },
  heroT: {
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 29,
    color: '#fff',
    marginBottom: 4,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowRadius: 12,
    textShadowOffset: { width: 0, height: 2 },
  },
  heroS: { fontSize: 14, color: '#ffd9e6', marginBottom: 12 },
  hrow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  start: {
    flex: 1,
    backgroundColor: '#f5b300',
    borderRadius: 99,
    paddingVertical: 12,
    alignItems: 'center',
  },
  startText: { color: '#3a2400', fontSize: 15, fontWeight: '700' },
  hcnt: { fontSize: 13, color: '#ffd9e6' },
  // rail
  railItem: { width: 84, alignItems: 'center' },
  railCover: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 2,
    marginBottom: 8,
  },
  railText: { fontSize: 14, fontWeight: '600', lineHeight: 18, textAlign: 'center' },
  // poster
  pcover: { borderRadius: 16, padding: 12 },
  pTitle: { marginTop: 9, fontSize: 16, fontWeight: '700' },
  pGenre: { fontSize: 13.5 },
  cnt: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(20,20,22,0.8)',
  },
  cntText: { color: '#fff', fontSize: 12.5, fontWeight: '700' },
  rank10: {
    position: 'absolute',
    left: 8,
    bottom: 0,
    fontSize: 64,
    fontWeight: '900',
    lineHeight: 70,
    fontFamily: DISPLAY_FONT,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowRadius: 10,
    textShadowOffset: { width: 0, height: 3 },
  },
  // genre tiles
  gtile: { flex: 1, alignItems: 'center', minWidth: 0 },
  gt: {
    height: 62,
    alignSelf: 'stretch',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gLabel: { fontSize: 13, fontWeight: '600', marginTop: 6 },
  // top 10
  t10: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  t10n: {
    width: 34,
    textAlign: 'center',
    fontSize: 44,
    fontWeight: '700',
    color: '#0d0b12',
    textShadowColor: PINK,
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 0 },
  },
  t10p: { width: 50, height: 64, borderRadius: 12 },
  t10m: { flex: 1, minWidth: 0 },
  t10t: { fontSize: 16, fontWeight: '600' },
  t10g: { fontSize: 13 },
  // list row
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  rankN: { width: 26, textAlign: 'center', fontFamily: DISPLAY_FONT, fontSize: 26 },
  rowCover: { width: 70, height: 92, borderRadius: 12 },
  rowMeta: { flex: 1, minWidth: 0 },
  rowTitleLine: { flexDirection: 'row', alignItems: 'center' },
  rowT: { fontSize: 18, fontWeight: '700', flexShrink: 1 },
  badge: { marginLeft: 6, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  rowG: { fontSize: 13 },
  rowS: { fontSize: 14, marginTop: 2 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99 },
  pillText: { fontSize: 14, fontWeight: '600' },
  // grid
  gridCover: { borderRadius: 16, paddingVertical: 14, paddingHorizontal: 12 },
  gridT: { marginTop: 8, fontSize: 15, fontWeight: '700' },
  gridG: { fontSize: 13 },
});
