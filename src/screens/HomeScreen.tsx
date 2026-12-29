import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { Header, Tabs } from '../components/Chrome';
import {
  GenreTile,
  GridCard,
  HeroSlide,
  ListRow,
  PosterCard,
  RailItem,
  Top10Row,
} from '../components/StoryCards';
import { HeroDots } from '../components/HeroDots';
import { useHeroAutoScroll } from '../hooks/useHeroAutoScroll';
import {
  GENRES,
  inGenre,
  PopMap,
  sortNew,
  sortPop,
  TABS,
} from '../data/stories';
import { CONFIG } from '../config';
import { PINK, useColors } from '../theme';
import type { Story } from '../types';

type Props = {
  stories: Story[];
  pop: PopMap;
  /// Jin kahaniyon ki chat shuru ho chuki hai (abhi khali, chat screen ke baad bharegi).
  continueList: Story[];
  coins: number;
  refreshing: boolean;
  onRefresh: () => void;
  onOpen: (s: Story) => void;
  onSearch: () => void;
  onChats: () => void;
  onCoins: () => void;
  onProfile: () => void;
};

const PAD = 20;
/// Story = jiske genre me 'Story' likha ho (creator me genre: Story, Romance, Drama)
const isStory = (s: Story) => /\bstory\b/i.test(s.genre || '');
const HERO_GAP = 14;
/// Hero card par sirf sabse naye itne characters dikhenge. Purane delete nahi honge, bas hero se hat jayenge.
const HERO_LIMIT = 10;

function SecHead({
  title,
  link,
  onLink,
}: {
  title: string;
  link?: string;
  onLink?: () => void;
}) {
  const c = useColors();
  return (
    <View style={styles.sechead}>
      <Text style={[styles.h2, { color: c.text }]}>{title}</Text>
      {link ? (
        <Pressable onPress={onLink}>
          <Text style={styles.lnk}>{link}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function HomeScreen(p: Props) {
  const c = useColors();
  const { width: W } = useWindowDimensions();
  const [tab, setTab] = useState('foryou');

  const L = p.stories;
  const heroW = W - PAD * 2;
  const heroStep = heroW + HERO_GAP;
  // Do card ek line me: beech ki jagah (space-between) card nahi, isliye thodi si extra jagah chhodi hai
  // (pehle ekdam barabar naap tha, isse web par doosra card neeche chala jata tha)
  const gridW = Math.floor((W - PAD * 2 - 16) / 2);

  const byNew = useMemo(() => sortNew(L), [L]);
  const byPop = useMemo(() => sortPop(L, p.pop), [L, p.pop]);
  // Hero card: sirf naye HERO_LIMIT characters
  const heroList = useMemo(() => byNew.slice(0, HERO_LIMIT), [byNew]);
  const hasChat = useMemo(
    () => new Set(p.continueList.map((s) => s.id)),
    [p.continueList],
  );
  const popOf = (id: string) => p.pop[id] || 0;

  // Hero auto-scroll: sirf Home tab par chalega
  const hero = useHeroAutoScroll({
    count: heroList.length,
    step: heroStep,
    enabled: tab === 'foryou',
  });

  let body: React.ReactNode;

  if (tab === 'foryou') {
    const shown = new Set([...byNew.slice(0, 8), ...byPop.slice(0, 4)].map((s) => s.id));
    const rest = L.filter((s) => !shown.has(s.id));
    const grid = rest.length ? rest : L;
    body = (
      <View>
        <ScrollView
          ref={hero.ref}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={heroStep}
          decelerationRate="fast"
          onScroll={(e) => hero.onScroll(e.nativeEvent.contentOffset.x)}
          onScrollBeginDrag={hero.onDragStart}
          onScrollEndDrag={hero.onDragEnd}
          onMomentumScrollEnd={hero.onDragEnd}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingHorizontal: PAD, gap: HERO_GAP }}
        >
          {heroList.map((s) => (
            <HeroSlide
              key={s.id}
              story={s}
              width={heroW}
              pop={popOf(s.id)}
              hasChat={hasChat.has(s.id)}
              onOpen={p.onOpen}
            />
          ))}
        </ScrollView>
        <HeroDots count={heroList.length} active={hero.index} />

        <View style={styles.pad}>
          <SecHead title="Chat jaari rakho" link="Sab dekho" onLink={p.onChats} />
        </View>
        {p.continueList.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: PAD, gap: 16 }}
          >
            {p.continueList.map((s) => (
              <RailItem key={s.id} story={s} onOpen={p.onOpen} />
            ))}
          </ScrollView>
        ) : (
          <Text style={[styles.empty, { color: c.muted }]}>
            Abhi koi chat shuru nahi hui. Upar se kahani chuno aur AI ke saath kahani aage badhao.
          </Text>
        )}

        <View style={styles.pad}>
          <SecHead title="New release" link="Sab dekho" onLink={() => setTab('new')} />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: PAD, gap: 12 }}
        >
          {byNew.slice(0, 8).map((s) => (
            <PosterCard
              key={s.id}
              story={s}
              pop={popOf(s.id)}
              width={124}
              height={170}
              onOpen={p.onOpen}
            />
          ))}
        </ScrollView>

        <View style={styles.pad}>
          <SecHead title="Popular genres" />
          <View style={styles.gtiles}>
            {GENRES.map((g) => (
              <GenreTile
                key={g.id}
                id={g.id}
                label={g.label}
                onPress={() => setTab('g_' + g.id)}
              />
            ))}
          </View>

          <SecHead title="Top 10 is hafte" link="Sab dekho" onLink={() => setTab('top')} />
          {byPop.slice(0, 4).map((s, i) => (
            <Top10Row
              key={s.id}
              story={s}
              index={i + 1}
              pop={popOf(s.id)}
              onOpen={p.onOpen}
            />
          ))}

          <SecHead title="Explore more" />
          <View style={styles.grid}>
            {grid.map((s) => (
              <PosterCard
                key={s.id}
                story={s}
                pop={popOf(s.id)}
                width={gridW}
                height={Math.round((gridW * 4) / 3)}
                onOpen={p.onOpen}
              />
            ))}
          </View>
        </View>
      </View>
    );
  } else if (tab === 'new') {
    body = (
      <View style={styles.pad}>
        {byNew.map((s) => (
          <ListRow key={s.id} story={s} onOpen={p.onOpen} />
        ))}
      </View>
    );
  } else if (tab === 'top') {
    body = (
      <View style={styles.pad}>
        {byPop.map((s, i) => (
          <ListRow key={s.id} story={s} rank={i + 1} onOpen={p.onOpen} />
        ))}
      </View>
    );
  } else if (tab.indexOf('g_') === 0) {
    const g = GENRES.find((x) => 'g_' + x.id === tab);
    const list = g ? L.filter((s) => inGenre(s, g)) : [];
    body = (
      <View style={styles.pad}>
        {list.length ? (
          <View style={styles.grid}>
            {list.map((s) => (
              <PosterCard
                key={s.id}
                story={s}
                pop={popOf(s.id)}
                width={gridW}
                height={Math.round((gridW * 4) / 3)}
                onOpen={p.onOpen}
              />
            ))}
          </View>
        ) : (
          <Text style={[styles.empty0, { color: c.muted }]}>
            Is genre me abhi koi kahani nahi hai. Character banate waqt genre me "
            {g ? g.label : ''}" likho to wo yahan dikhegi.
          </Text>
        )}
      </View>
    );
  } else if (tab === 'story') {
    const list = L.filter(isStory);
    body = (
      <View style={styles.pad}>
        {list.length ? (
          <View style={styles.grid}>
            {list.map((s) => (
              <PosterCard
                key={s.id}
                story={s}
                pop={popOf(s.id)}
                width={gridW}
                height={Math.round((gridW * 4) / 3)}
                onOpen={p.onOpen}
              />
            ))}
          </View>
        ) : (
          <Text style={[styles.empty0, { color: c.muted }]}>
            Abhi koi story nahi hai. Creator me genre me "Story" likho to wo yahan dikhegi.
          </Text>
        )}
      </View>
    );
  } else {
    body = (
      <View style={styles.pad}>
        <View style={styles.grid}>
          {L.map((s) => (
            <GridCard key={s.id} story={s} width={gridW} onOpen={p.onOpen} />
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header
        appName={CONFIG.appName}
        coins={p.coins}
        showSearch
        onSearch={p.onSearch}
        onCoins={p.onCoins}
        onProfile={p.onProfile}
      />
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={
          <RefreshControl
            refreshing={p.refreshing}
            onRefresh={p.onRefresh}
            tintColor={PINK}
          />
        }
      >
        {body}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: PAD },
  sechead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 28,
    marginBottom: 14,
  },
  h2: { fontSize: 22, fontWeight: '700' },
  lnk: { fontSize: 13, color: PINK, fontWeight: '600' },
  empty: { fontSize: 15, paddingHorizontal: PAD, paddingVertical: 6 },
  empty0: { fontSize: 15, paddingVertical: 6 },
  gtiles: { flexDirection: 'row', gap: 10 },
  // Do kolum: card ke beech ki jagah space-between se aati hai, upar-neeche ka gap rowGap se
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 18 },
});
