import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { generateHints } from './src/ai/hints';
import { generateReply } from './src/ai/reply';
import { BottomNav, NavKey } from './src/components/Chrome';
import { Toast } from './src/components/Toast';
import {
  addAiMessage,
  addHiddenMessage,
  addUserMessage,
  ChatMap,
  continueList,
  loadChats,
  NEXT_MSG,
  removeChat,
  resetChat,
  saveChats,
} from './src/data/chats';
import {
  DEFAULT_PROFILE,
  loadProfile,
  phoneOk,
  Profile,
  saveProfile,
} from './src/data/profile';
import { CONFIG } from './src/config';
import { shareText } from './src/data/share';
import {
  Content,
  EMPTY_CONTENT,
  loadContent,
  mergeStories,
} from './src/data/stories';
import { AuthProvider, useAuth } from './src/fb/AuthContext';
import { addDoc, COIN_COST, getDoc } from './src/fb/rest';
import { ChatScreen } from './src/screens/ChatScreen';
import { ChatsScreen } from './src/screens/ChatsScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { palette, ThemeContext } from './src/theme';
import type { Story } from './src/types';

type Flags = Record<string, boolean>;

function Main({ toast }: { toast: (msg: string) => void }) {
  const auth = useAuth();
  const [content, setContent] = useState<Content>(EMPTY_CONTENT);
  const [refreshing, setRefreshing] = useState(false);
  const [chats, setChats] = useState<ChatMap>({});
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [info, setInfo] = useState<Record<string, any>>({});
  const [nav, setNav] = useState<NavKey>('home');
  const [openId, setOpenId] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [busy, setBusy] = useState<Flags>({});
  const [retrying, setRetrying] = useState<Flags>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [unread, setUnread] = useState<Record<string, number>>({});

  const stories = useMemo(() => mergeStories(content), [content]);
  const opened = openId ? stories.find((s) => s.id === openId) || null : null;
  const started = useMemo(() => continueList(stories, chats), [stories, chats]);
  const totalUnread = Object.keys(unread).reduce((n, k) => n + (unread[k] || 0), 0);

  // Taaza value ke liye refs (AI ka kaam beech me chalta hai)
  const chatsRef = useRef<ChatMap>(chats);
  const storiesRef = useRef<Story[]>(stories);
  const openIdRef = useRef<string | null>(openId);
  const profileRef = useRef<Profile>(profile);
  const infoRef = useRef<Record<string, any>>(info);
  const busyRef = useRef<Flags>({});
  storiesRef.current = stories;
  openIdRef.current = openId;
  profileRef.current = profile;
  infoRef.current = info;

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setContent(await loadContent());
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadContent().then(setContent);
    loadProfile().then(setProfile);
  }, []);

  // Chats phone me save rehti hain
  const chatsLoaded = useRef(false);
  useEffect(() => {
    loadChats().then((c) => {
      chatsLoaded.current = true;
      chatsRef.current = c;
      setChats(c);
    });
  }, []);
  useEffect(() => {
    if (chatsLoaded.current) saveChats(chats);
  }, [chats]);

  // Creator ke global niyam (app/settings) Firebase se
  const uid = auth.user ? auth.user.uid : '';
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const tok = await auth.getToken();
        const d = await getDoc('app/settings', tok);
        if (alive && d) setInfo(d);
      } catch (e) {
        // niyam na mile to bhi chat chale
      }
    })();
    return () => {
      alive = false;
    };
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Android ka back button
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (profileOpen) {
        setProfileOpen(false);
        return true;
      }
      if (openId) {
        setOpenId(null);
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

  // App ke andar wala back (teer wala button)
  const goBack = () => {
    const w: any = globalThis;
    if (Platform.OS === 'web' && w.history && w.history.length > 1) {
      w.history.back();
    } else if (profileOpen) {
      setProfileOpen(false);
    } else {
      setOpenId(null);
    }
  };

  const open = (s: Story) => {
    setOpenId(s.id);
    setUnread((u) => ({ ...u, [s.id]: 0 }));
  };
  const toProfile = () => setProfileOpen(true);

  /// Login aur phone ki jaanch (suggestions ke liye bhi chahiye).
  const gateLogin = (): string | null => {
    if (!auth.ready) return 'Ek second ruko, login check ho raha hai...';
    if (!auth.user) {
      setProfileOpen(true);
      return 'Chat ke liye pehle login karo ya naya account banao';
    }
    if (!phoneOk(profile.phone)) {
      setProfileOpen(true);
      return 'Chat ke liye sahi phone number daalo (10 ank)';
    }
    return null;
  };

  /// Chat se pehle ki poori jaanch (index.html ke gate aur coinOk jaisi). Masla ho to message milta hai.
  const gate = (): string | null => {
    const login = gateLogin();
    if (login) return login;
    if (auth.coins == null) return 'Coins load ho rahe hain, ek second ruko...';
    if (auth.coins < COIN_COST) return 'Coins khatam ho gaye. Coins kharidna agle step me aayega.';
    return null;
  };

  const runAi = async (id: string) => {
    const story = storiesRef.current.find((s) => s.id === id);
    const chat = chatsRef.current[id];
    if (!story || !chat || busyRef.current[id]) return;
    busyRef.current = { ...busyRef.current, [id]: true };
    setBusy((b) => ({ ...b, [id]: true }));
    setErrors((e) => ({ ...e, [id]: null }));
    try {
      const r = await generateReply(
        story,
        chat,
        { name: profileRef.current.name, info: infoRef.current, getToken: auth.getToken },
        { onRetry: () => setRetrying((x) => ({ ...x, [id]: true })) },
      );
      const next = addAiMessage(chatsRef.current, id, r.text);
      chatsRef.current = next;
      setChats(next);
      if (r.charged) auth.refreshCoins();
      else auth.spend(COIN_COST);
      if (openIdRef.current !== id) {
        setUnread((u) => ({ ...u, [id]: (u[id] || 0) + 1 }));
      }
    } catch (e: any) {
      setErrors((x) => ({
        ...x,
        [id]: (e && e.message) || 'Kuch galat ho gaya. Dobara koshish karo.',
      }));
    }
    busyRef.current = { ...busyRef.current, [id]: false };
    setBusy((b) => ({ ...b, [id]: false }));
    setRetrying((x) => ({ ...x, [id]: false }));
  };

  const sendMessage = (id: string, text: string): boolean => {
    const t = text.trim();
    if (!t) return false;
    const problem = gate();
    if (problem) {
      toast(problem);
      return false;
    }
    const next = addUserMessage(chatsRef.current, id, t);
    chatsRef.current = next;
    setChats(next);
    runAi(id);
    return true;
  };

  /// Suggestions (bulb): 3 chhote reply. Coins nahi kat'te.
  const fetchHints = async (id: string): Promise<string[]> => {
    const problem = gateLogin();
    if (problem) throw new Error(problem);
    const story = storiesRef.current.find((s) => s.id === id);
    if (!story) throw new Error('Kahani nahi mili');
    const chat = chatsRef.current[id] || { messages: [], updated: 0 };
    return generateHints(story, chat, {
      name: profileRef.current.name,
      info: infoRef.current,
      getToken: auth.getToken,
    });
  };

  /// "Kahani aage badhao": AI ko chhupa message jata hai, jawab aata hai, coins kat'te hain.
  const nextStory = (id: string) => {
    if (busyRef.current[id]) return;
    const problem = gate();
    if (problem) {
      toast(problem);
      return;
    }
    const next = addHiddenMessage(chatsRef.current, id, NEXT_MSG);
    chatsRef.current = next;
    setChats(next);
    runAi(id);
  };

  const retry = (id: string) => {
    const problem = gate();
    if (problem) {
      toast(problem);
      return;
    }
    runAi(id);
  };

  // ---- teen-dot menu ke kaam ----
  const restartChat = (id: string) => {
    const next = resetChat(chatsRef.current, id);
    chatsRef.current = next;
    setChats(next);
    setErrors((e) => ({ ...e, [id]: null }));
    setUnread((u) => ({ ...u, [id]: 0 }));
    toast('Kahani restart ho gayi');
  };

  const deleteChat = (id: string) => {
    const next = removeChat(chatsRef.current, id);
    chatsRef.current = next;
    setChats(next);
    setErrors((e) => ({ ...e, [id]: null }));
    setUnread((u) => ({ ...u, [id]: 0 }));
    toast('Chat delete ho gayi');
    goBack();
  };

  const sendReport = async (id: string, reason: string, note: string): Promise<boolean> => {
    try {
      const tok = await auth.getToken();
      await addDoc(
        'reports',
        { story: id, reason, note, at: Date.now(), by: auth.user ? auth.user.uid : 'guest' },
        tok,
      );
      return true;
    } catch (e) {
      return false;
    }
  };

  const shareStory = async (s: Story) => {
    const r = await shareText(s.title + (s.sub ? ' - ' + s.sub : ''), CONFIG.siteUrl);
    if (r === 'copied') toast('Link copy ho gaya');
    else if (r === 'failed') toast('Share nahi ho paya');
  };

  const savePro = (p: Profile) => {
    setProfile(p);
    profileRef.current = p;
    saveProfile(p);
  };

  const coins = auth.coins == null ? 0 : auth.coins;

  let screen: React.ReactNode;
  let showNav = true;
  if (profileOpen) {
    screen = (
      <ProfileScreen
        profile={profile}
        onSaveProfile={savePro}
        onBack={goBack}
        toast={toast}
      />
    );
    showNav = false;
  } else if (opened) {
    screen = (
      <ChatScreen
        story={opened}
        chat={chats[opened.id]}
        userName={profile.name}
        busy={!!busy[opened.id]}
        retrying={!!retrying[opened.id]}
        error={errors[opened.id] || null}
        onBack={goBack}
        onRetry={() => retry(opened.id)}
        menuActions={{
          restart: () => restartChat(opened.id),
          remove: () => deleteChat(opened.id),
          report: (reason, note) => sendReport(opened.id, reason, note),
          share: () => shareStory(opened),
        }}
        toast={toast}
        onSend={(t) => sendMessage(opened.id, t)}
        onHints={() => fetchHints(opened.id)}
        onNext={() => nextStory(opened.id)}
      />
    );
    showNav = false;
  } else if (nav === 'search') {
    screen = (
      <SearchScreen
        stories={stories}
        coins={coins}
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
        coins={coins}
        unread={unread}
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
        coins={coins}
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
    <View style={{ flex: 1 }}>
      {screen}
      {showNav ? (
        <BottomNav
          active={nav}
          unread={totalUnread}
          onPress={(k) => {
            setProfileOpen(false);
            setNav(k);
          }}
        />
      ) : null}
    </View>
  );
}

export default function App() {
  const colors = palette.dark;
  const [msg, setMsg] = useState('');
  const timer = useRef<any>(null);
  const toast = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(''), 3800);
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeContext.Provider value={colors}>
        <StatusBar style="light" />
        <AuthProvider onToast={toast}>
          <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
            <View style={{ flex: 1 }}>
              <Main toast={toast} />
              <Toast message={msg} />
            </View>
          </SafeAreaView>
        </AuthProvider>
      </ThemeContext.Provider>
    </SafeAreaProvider>
  );
}
