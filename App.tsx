import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { BottomNav, NavKey } from './src/components/Chrome';
import {
  addUserMessage,
  ChatMap,
  continueList,
  loadChats,
  saveChats,
} from './src/data/chats';
import {
  Content,
  EMPTY_CONTENT,
  loadContent,
  mergeStories,
} from './src/data/stories';
import { ChatScreen } from './src/screens/ChatScreen';
import { ChatsScreen } from './src/screens/ChatsScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SearchScreen } from './src/screens/SearchScreen';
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

const USER_NAME = 'Tum';

export default function App() {
  const colors = palette.dark;
  const [content, setContent] = useState<Content>(EMPTY_CONTENT);
  const [refreshing, setRefreshing] = useState(false);
  const [chats, setChats] = useState<ChatMap>({});
  const [nav, setNav] = useState<NavKey>('home');
  const [openId, setOpenId] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);

  const stories = useMemo(() => mergeStories(content), [content]);
  const opened = openId ? stories.find((s) => s.id === openId) || null : null;
  const started = useMemo(() => continueList(stories, chats), [stories, chats]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setContent(await loadContent());
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadContent().then(setContent);
  }, []);

  // Chats phone me save rehti hain
  const chatsLoaded = useRef(false);
  useEffect(() => {
    loadChats().then((c) => {
      chatsLoaded.current = true;
      setChats(c);
    });
  }, []);
  useEffect(() => {
    if (chatsLoaded.current) saveChats(chats);
  }, [chats]);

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

  // Web preview me Chrome ka back button bhi app ke andar chale.
  // (Android app me upar wala BackHandler ye kaam karta hai.)
  const firstNav = useRef(true);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const w: any = globalThis;
    const st = { nav, profileOpen, openId };
    if (firstNav.current) {
      firstNav.current = false;
      w.history.replaceState(st, '');
      return;
    }
    const cur = w.history.state;
    if (
      cur &&
      cur.nav === nav &&
      cur.profileOpen === profileOpen &&
      cur.openId === openId
    ) {
      return;
    }
    w.history.pushState(st, '');
  }, [nav, profileOpen, openId]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const w: any = globalThis;
    const onPop = (e: any) => {
      const st = e && e.state;
      setNav(st && st.nav ? st.nav : 'home');
      setProfileOpen(!!(st && st.profileOpen));
      setOpenId(st && st.openId ? st.openId : null);
    };
    w.addEventListener('popstate', onPop);
    return () => w.removeEventListener('popstate', onPop);
  }, []);

  // App ke andar wala back (chat ke page ka teer)
  const goBack = () => {
    const w: any = globalThis;
    if (Platform.OS === 'web' && w.history && w.history.length > 1) {
      w.history.back();
    } else {
      setOpenId(null);
    }
  };

  const open = (s: Story) => setOpenId(s.id);
  const sendMessage = (id: string, text: string) =>
    setChats((prev) => addUserMessage(prev, id, text));
  const toProfile = () => setProfileOpen(true);

  let screen: React.ReactNode;
  let showNav = true;
  if (opened) {
    screen = (
      <ChatScreen
        story={opened}
        chat={chats[opened.id]}
        userName={USER_NAME}
        onBack={goBack}
        onSend={(t) => sendMessage(opened.id, t)}
      />
    );
    showNav = false;
  } else if (profileOpen) {
    screen = <ComingSoon title="Profile" />;
    showNav = false;
  } else if (nav === 'search') {
    screen = (
      <SearchScreen
        stories={stories}
        coins={0}
        onOpen={open}
        onCoins={toProfile}
        onProfile={toProfile}
      />
    );
  } else if (nav === 'chats') {
    screen = (
      <ChatsScreen
        stories={stories}
        chats={chats}
        coins={0}
        unread={{}}
        onOpen={open}
        onCoins={toProfile}
        onProfile={toProfile}
      />
    );
  } else {
    screen = (
      <HomeScreen
        stories={stories}
        pop={{}}
        continueList={started}
        coins={0}
        refreshing={refreshing}
        onRefresh={refresh}
        onOpen={open}
        onSearch={() => setNav('search')}
        onChats={() => setNav('chats')}
        onCoins={toProfile}
        onProfile={toProfile}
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
