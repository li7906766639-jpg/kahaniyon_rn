import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { BottomNav, NavKey } from './src/components/Chrome';
import {
  Content,
  EMPTY_CONTENT,
  loadContent,
  mergeStories,
} from './src/data/stories';
import { HomeScreen } from './src/screens/HomeScreen';
import { StoryScreen } from './src/screens/StoryScreen';
import { palette, ThemeContext } from './src/theme';
import type { Story } from './src/types';

/// Jo screens abhi banni baaki hain unki jagah.
function ComingSoon({ title }: { title: string }) {
  const c = palette.dark;
  return (
    <View style={[styles.soon, { backgroundColor: c.bg }]}>
      <Text style={[styles.soonT, { color: c.text }]}>{title}</Text>
      <Text style={[styles.soonS, { color: c.muted }]}>Ye screen agle step me banegi.</Text>
    </View>
  );
}

export default function App() {
  const colors = palette.dark;
  const [content, setContent] = useState<Content>(EMPTY_CONTENT);
  const [refreshing, setRefreshing] = useState(false);
  const [nav, setNav] = useState<NavKey>('home');
  const [openId, setOpenId] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);

  const stories = useMemo(() => mergeStories(content), [content]);
  const opened = openId ? stories.find((s) => s.id === openId) || null : null;

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setContent(await loadContent());
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadContent().then(setContent);
  }, []);

  // Android ka back button
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (openId) {
        setOpenId(null);
        return true;
      }
      if (profileOpen) {
        setProfileOpen(false);
        return true;
      }
      if (nav !== 'home') {
        setNav('home');
        return true;
      }
      return false; // home par back = app band
    });
    return () => sub.remove();
  }, [openId, profileOpen, nav]);

  const open = (s: Story) => setOpenId(s.id);

  let screen: React.ReactNode;
  let showNav = true;
  if (opened) {
    screen = <StoryScreen story={opened} onBack={() => setOpenId(null)} />;
    showNav = false;
  } else if (profileOpen) {
    screen = <ComingSoon title="Profile" />;
    showNav = false;
  } else if (nav === 'search') {
    screen = <ComingSoon title="Search" />;
  } else if (nav === 'chats') {
    screen = <ComingSoon title="Aapki chats" />;
  } else {
    screen = (
      <HomeScreen
        stories={stories}
        pop={{}}
        continueList={[]}
        coins={0}
        refreshing={refreshing}
        onRefresh={refresh}
        onOpen={open}
        onSearch={() => setNav('search')}
        onChats={() => setNav('chats')}
        onCoins={() => setProfileOpen(true)}
        onProfile={() => setProfileOpen(true)}
      />
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeContext.Provider value={colors}>
        <StatusBar style="light" />
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
          <View style={{ flex: 1 }}>
            {screen}
            {showNav ? (
              <BottomNav
                active={nav}
                unread={0}
                onPress={(k) => {
                  setProfileOpen(false);
                  setNav(k);
                }}
              />
            ) : null}
          </View>
        </SafeAreaView>
      </ThemeContext.Provider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  soon: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  soonT: { fontSize: 26, fontWeight: '700' },
  soonS: { marginTop: 8, fontSize: 15 },
});
