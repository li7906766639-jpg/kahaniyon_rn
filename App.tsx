import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { generateHints } from './src/ai/hints';
import { generateScenePhoto, getPhotoCfg } from './src/ai/photo';
import { generateReply } from './src/ai/reply';
import { BottomNav, NavKey } from './src/components/Chrome';
import { Toast } from './src/components/Toast';
import {
  addAiMessage,
  addHiddenMessage,
  addUserMessage,
  ChatMap,
  continueList,
  cutAfter,
  cutFrom,
  imgKeysCut,
  imgKeysOf,
  loadChats,
  NEXT_MSG,
  removeChat,
  resetChat,
  saveChats,
  setMsgImg,
} from './src/data/chats';
import {
  DEFAULT_PROFILE,
  loadProfile,
  phoneKey,
  phoneOk,
  Profile,
  saveProfile,
} from './src/data/profile';
import { CONFIG } from './src/config';
import { uploadChatLog } from './src/data/chatSync';
import { mergeInfo } from './src/data/appInfo';
import { dropImgs, newImgKey, saveImg } from './src/data/photoStore';
import { prefetchImages } from './src/data/prefetch';
import { savePays } from './src/data/coins';
import { useNet } from './src/data/online';
import { shareText } from './src/data/share';
import { speakText, stopSpeech } from './src/data/speak';
import { loadSplashPick, syncSplash } from './src/data/splash';
import {
  Content,
  cacheContent,
  EMPTY_CONTENT,
  cacheBoys,
  loadBoysContent,
  loadCachedBoys,
  loadCachedContent,
  loadContent,
  mergeStories,
} from './src/data/stories';
import { AuthProvider, useAuth } from './src/fb/AuthContext';
import { addDoc, COIN_COST, getDoc } from './src/fb/rest';
import { AccountScreen } from './src/screens/AccountScreen';
import { ChatScreen } from './src/screens/ChatScreen';
import { ChatsScreen } from './src/screens/ChatsScreen';
import { CoinsScreen } from './src/screens/CoinsScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { OfflineScreen } from './src/screens/OfflineScreen';
import { SkeletonScreen } from './src/screens/SkeletonScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { PurchaseHistoryScreen } from './src/screens/PurchaseHistoryScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { SplashPhotoScreen } from './src/screens/SplashPhotoScreen';
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import { palette, ThemeContext } from './src/theme';
import type { Story } from './src/types';

type Flags = Record<string, boolean>;

// Poori screen bharne wala style (naye React Native me absoluteFill nahi milta, isliye seedha likha hai)
const FILL = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0 };
const LOADING_MS = 2000; // loading screen kam se kam itni der

// Phone ka pehla parda (icon wala) tab tak rukega jab tak hamari splash photo taiyar na ho.
// Isse beech me kaali ya faltu screen nahi dikhti.
SplashScreen.preventAutoHideAsync().catch(() => {});

function Main({ toast }: { toast: (msg: string) => void }) {
  const auth = useAuth();
  // App bina internet ke nahi chalti: net na ho to Offline screen poori screen par aa jati hai
  const net = useNet();
  const online = net.online;
  const ins = useSafeAreaInsets();
  const [content, setContent] = useState<Content>(EMPTY_CONTENT);
  // Ladkon ke characters (connect/boys.json). Sirf ladki users ko dikhenge.
  const [boys, setBoys] = useState<Content | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [chats, setChats] = useState<ChatMap>({});
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [profileReady, setProfileReady] = useState(false);
  const [cloud, setCloud] = useState<Record<string, any>>({});
  const [nav, setNav] = useState<NavKey>('home');
  const [openId, setOpenId] = useState<string | null>(null);
  const [ov, setOv] = useState<string[]>([]);
  const [buyFrom, setBuyFrom] = useState<{ id: string; title: string } | null>(null);
  const [busy, setBusy] = useState<Flags>({});
  const [retrying, setRetrying] = useState<Flags>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const speakTok = useRef(0);
  // Splash photo: app kholte hi 2.5 second (phone me save photos me se koi ek). undefined = abhi padh rahe hain
  const [splash, setSplash] = useState<{ photo: string; name: string } | null | undefined>(undefined);

  // ---- App kholne ka kram ----
  // Net hai:   splash photo -> loading screen -> home
  // Net nahi:  Offline screen -> (net aate hi) loading screen -> splash photo -> home
  const [stage, setStage] = useState<'check' | 'wait' | 'splash' | 'loading' | 'done'>('check');
  const startOnline = useRef(true);
  const [loadWaited, setLoadWaited] = useState(false);
  const nextStage = useCallback((from: 'splash' | 'loading') => {
    if (startOnline.current) setStage(from === 'splash' ? 'loading' : 'done');
    else setStage(from === 'loading' ? 'splash' : 'done');
  }, []);
  // Net na ho to pehle loading screen, 40 second baad seedha Offline screen
  const [offlineLong, setOfflineLong] = useState(false);
  const [imgBusy, setImgBusy] = useState<string | null>(null);
  const imgBusyRef = useRef<string | null>(null);

  const info = useMemo(() => mergeInfo(cloud), [cloud]);
  // Kahaniyan: user ke gender ke hisaab se (ladki -> connect/boys.json, ladka -> content.json)
  const stories = useMemo(
    () => mergeStories(content, boys, profile.gender),
    [content, boys, profile.gender],
  );
  // Creator ne app ka naam badla ho to header, welcome, splash sab jagah wahi dikhe
  if (info.appName) CONFIG.appName = String(info.appName).toLowerCase();
  // Creator ke chat ke rang aur akshar ka size (app settings se, bina APK banaye badalte hain)
  const look = useMemo(
    () => ({
      ai: info.aiBubbleColor,
      aiText: info.aiTextColor,
      em: info.narrationColor,
      user: info.userBubbleColor,
      userText: info.userTextColor,
      font: Number(info.chatFont) || undefined,
    }),
    [info],
  );
  // Creator ne photo ki setting bheji ho tabhi camera button dikhta hai
  const photoCfg = useMemo(() => getPhotoCfg(info), [info]);

  // Saari photos peeche se download karke phone me save karo
  useEffect(() => {
    prefetchImages(stories);
  }, [stories]);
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

  const netContent = useRef(false);
  const netBoys = useRef(false);
  const applyContent = useCallback((c: Content) => {
    netContent.current = true;
    setContent(c);
    cacheContent(c);
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    const c = await loadContent();
    if (c) applyContent(c);
    else toast('Naya content nahi aa paya. Internet check karo.');
    const b = await loadBoysContent();
    if (b) {
      netBoys.current = true;
      setBoys(b);
      cacheBoys(b);
    }
    setRefreshing(false);
  }, [applyContent, toast]);

  useEffect(() => {
    // pehle phone me saved content (turant), phir net se naya
    loadCachedContent().then((c) => {
      if (c && !netContent.current) setContent(c);
    });
    loadContent().then((c) => {
      if (c) applyContent(c);
    });
    // Ladke ke characters: pehle phone ka saved content (turant), phir net se naya
    loadCachedBoys().then((b) => {
      if (b && !netBoys.current) setBoys(b);
    });
    loadBoysContent().then((b) => {
      if (b) {
        netBoys.current = true;
        setBoys(b);
        cacheBoys(b);
      }
    });
    loadProfile().then((p) => {
      setProfile(p);
      profileRef.current = p;
      setProfileReady(true);
    });
  }, [applyContent]);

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

  // RN ki chats cloud par (creator ke "User chats dekho" ke liye): har badlav ke 3 second baad
  const syncTimer = useRef<any>(null);
  useEffect(() => {
    if (!chatsLoaded.current || !auth.user || !phoneOk(profile.phone)) return;
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(async () => {
      try {
        const tok = await auth.getToken();
        if (!tok || !auth.user) return;
        await uploadChatLog({
          uid: auth.user.uid,
          email: auth.user.email,
          name: profile.name,
          phone: phoneKey(profile.phone),
          chats,
          stories,
          avatar: profile.avatar,
          idToken: tok,
        });
      } catch (e) {
        // net nahi hai to agli baar
      }
    }, 3000);
    return () => {
      if (syncTimer.current) clearTimeout(syncTimer.current);
    };
  }, [chats, auth.user, profile.phone, profile.name, profile.avatar]); // eslint-disable-line react-hooks/exhaustive-deps

  // Creator ke global niyam (app/settings) Firebase se: shuru me, har 1 minute me, aur app wapas khulne par
  const uid = auth.user ? auth.user.uid : '';
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const tok = await auth.getToken();
        const d = await getDoc('app/settings', tok);
        // sirf badlav ho tabhi state badlo (bekaar dobara-dobara screen na bane)
        if (alive && d) setCloud((prev) => (JSON.stringify(prev) === JSON.stringify(d) ? prev : d));
      } catch (e) {
        // niyam na mile to bhi chat chale
      }
    };
    load();
    const timer = setInterval(load, 60000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') load();
    });
    return () => {
      alive = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Phone ka pehla parda hatao
  const hideNative = useCallback(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  // Splash photo ke alawa har haal me parda turant hat jata hai; splash photo ho to uske taiyar hone par
  useEffect(() => {
    if (stage === 'check') return;
    if (stage === 'splash' && (splash === undefined || splash)) return;
    hideNative();
  }, [stage, splash, hideNative]);
  // Safety: kuch bhi ho, 4 second me parda hat jaye
  useEffect(() => {
    const t = setTimeout(hideNative, 4000);
    return () => clearTimeout(t);
  }, [hideNative]);

  // Kram: pehle net dekho, phir tay karo ki pehle kya dikhana hai
  useEffect(() => {
    if (stage === 'check' && net.known) {
      startOnline.current = net.online;
      setStage(net.online ? 'splash' : 'wait');
    } else if (stage === 'wait' && net.online) {
      setStage('loading');
    }
  }, [stage, net.known, net.online]);
  useEffect(() => {
    if (online) {
      setOfflineLong(false);
      return;
    }
    const t = setTimeout(() => setOfflineLong(true), 40000);
    return () => clearTimeout(t);
  }, [online]);
  // Splash photo na ho to wo kadam chhod do
  useEffect(() => {
    if (stage === 'splash' && splash === null) nextStage('splash');
  }, [stage, splash, nextStage]);
  // Loading screen kam se kam 2 second, aur login/profile padhne tak
  useEffect(() => {
    if (stage !== 'loading') {
      setLoadWaited(false);
      return;
    }
    const t = setTimeout(() => setLoadWaited(true), LOADING_MS);
    return () => clearTimeout(t);
  }, [stage]);
  useEffect(() => {
    if (stage === 'loading' && loadWaited && auth.ready && profileReady) nextStage('loading');
  }, [stage, loadWaited, auth.ready, profileReady, nextStage]);

  // Splash: pehle phone me save photo padho, aur creator ki nayi photos ho to utaar lo
  useEffect(() => {
    let alive = true;
    loadSplashPick()
      .then((p) => {
        if (alive) setSplash(p);
      })
      .catch(() => {
        if (alive) setSplash(null);
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    syncSplash(info, auth.getToken);
  }, [info.splashVer, info.splashCount, info.appName, (info.splashPhotos || []).length, uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Welcome screen aaye (logout ya Erase All ke baad) to baaki khuli screens band
  useEffect(() => {
    if (profileReady && !profile.onboarded) {
      setOv([]);
      setOpenId(null);
      setNav('home');
    }
  }, [profileReady, profile.onboarded]);

  // Android ka back button
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!online) return false; // Offline screen par back = app band
      if (ov.length) {
        setOv((x) => x.slice(0, -1));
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
  }, [openId, ov, nav, online]);

  // Web preview me Chrome ka back button bhi app ke andar chale.
  // Neeche ke tabs (Home / Search / Chats) ek jaise hain: kisi bhi tab se back dabao to seedha Home aaye,
  // pehle dekhe hue tabs ek ek karke nahi.
  const firstNav = useRef(true);
  const prevSt = useRef<{ nav: NavKey; ov: string; openId: string | null } | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const w: any = globalThis;
    const st = { nav, ov: ov.join('>'), openId };
    if (firstNav.current) {
      firstNav.current = false;
      w.history.replaceState(st, '');
      prevSt.current = st;
      return;
    }
    const cur = w.history.state;
    if (cur && cur.nav === nav && cur.ov === st.ov && cur.openId === openId) {
      prevSt.current = st;
      return;
    }
    const pv = prevSt.current;
    prevSt.current = st;
    // sirf tab badla hai (koi chat ya overlay nahi)
    const tabOnly = !!pv && pv.ov === '' && st.ov === '' && !pv.openId && !openId && pv.nav !== st.nav;
    if (tabOnly && st.nav === 'home') {
      // Home tab dabaya: ek kadam peeche (Home wali entry par), nayi entry nahi
      w.history.back();
      return;
    }
    if (tabOnly && pv && pv.nav !== 'home') {
      // ek tab se doosre tab: entry badal do, jodo nahi
      w.history.replaceState(st, '');
      return;
    }
    w.history.pushState(st, '');
  }, [nav, ov, openId]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const w: any = globalThis;
    const onPop = (e: any) => {
      const st = e && e.state;
      setNav(st && st.nav ? st.nav : 'home');
      setOv(st && st.ov ? String(st.ov).split('>') : []);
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
    } else if (ov.length) {
      setOv((x) => x.slice(0, -1));
    } else {
      setOpenId(null);
    }
  };

  const open = (s: Story) => {
    setOpenId(s.id);
    setUnread((u) => ({ ...u, [s.id]: 0 }));
  };
  const pushOv = (k: string) => setOv((x) => (x[x.length - 1] === k ? x : [...x, k]));
  const toProfile = () => pushOv('profile');
  const toCoins = () => {
    setBuyFrom(null);
    pushOv('coins');
  };

  /// Login aur phone ki jaanch (suggestions ke liye bhi chahiye).
  const gateLogin = (): string | null => {
    if (!auth.ready) return 'Ek second ruko, login check ho raha hai...';
    if (!auth.user) {
      pushOv('profile');
      return 'Chat ke liye pehle login karo ya naya account banao';
    }
    if (!phoneOk(profile.phone)) {
      pushOv('profile');
      return 'Chat ke liye sahi phone number daalo (10 ank)';
    }
    return null;
  };

  /// Chat se pehle ki poori jaanch (index.html ke gate aur coinOk jaisi). Masla ho to message milta hai.
  const gate = (): string | null => {
    const login = gateLogin();
    if (login) return login;
    if (auth.coins == null) return 'Coins load ho rahe hain, ek second ruko...';
    if (auth.coins < COIN_COST) {
      const st = openIdRef.current ? storiesRef.current.find((x) => x.id === openIdRef.current) : null;
      setBuyFrom(st ? { id: st.id, title: st.title } : null);
      pushOv('coins');
      return 'Coins khatam ho gaye. Naye coins kharido.';
    }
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
      if (r.cut) {
        toast(
          'Jawab adhura ruk gaya (' +
            (r.cut === 'CONNECTION' ? 'network beech me kat gaya' : r.cut) +
            '). "Kahani aage badhao" dabakar aage badha sakte ho.',
        );
      }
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

  /// Message ke neeche "aage badhao": us message ke baad ka sab hata kar chhupa message jata hai.
  const continueFrom = (id: string, mid: string) => {
    if (busyRef.current[id]) return;
    const problem = gate();
    if (problem) {
      toast(problem);
      return;
    }
    dropImgs(imgKeysCut(chatsRef.current, id, mid, true));
    const next = addHiddenMessage(cutAfter(chatsRef.current, id, mid), id, NEXT_MSG);
    chatsRef.current = next;
    setChats(next);
    setErrors((e) => ({ ...e, [id]: null }));
    runAi(id);
  };

  /// "Dobara banao": aakhri AI jawab hata kar naya jawab.
  const regenFrom = (id: string, mid: string) => {
    if (busyRef.current[id]) return;
    const problem = gate();
    if (problem) {
      toast(problem);
      return;
    }
    dropImgs(imgKeysCut(chatsRef.current, id, mid, false));
    const next = cutFrom(chatsRef.current, id, mid);
    chatsRef.current = next;
    setChats(next);
    setErrors((e) => ({ ...e, [id]: null }));
    runAi(id);
  };

  /// Photo se pehle ki jaanch: login, phone aur (agar photo ke coins lagte hain) coins.
  const gatePhoto = (cost: number): string | null => {
    const login = gateLogin();
    if (login) return login;
    if (cost > 0) {
      if (auth.coins == null) return 'Coins load ho rahe hain, ek second ruko...';
      if (auth.coins < cost) {
        const st = openIdRef.current ? storiesRef.current.find((x) => x.id === openIdRef.current) : null;
        setBuyFrom(st ? { id: st.id, title: st.title } : null);
        pushOv('coins');
        return 'Photo ke liye ' + cost + ' coins chahiye. Naye coins kharido.';
      }
    }
    return null;
  };

  /// Camera button: is message ke scene ki photo banao (creator.html ke genPhoto jaisa).
  const makePhoto = async (id: string, mid: string) => {
    const cfg = photoCfg;
    if (!cfg || imgBusyRef.current) return;
    const story = storiesRef.current.find((s) => s.id === id);
    const chat = chatsRef.current[id];
    const msg = chat && chat.messages.find((m) => m.id === mid);
    if (!story || !chat || !msg || !msg.t) return;
    const problem = gatePhoto(cfg.coins);
    if (problem) {
      toast(problem);
      return;
    }
    imgBusyRef.current = mid;
    setImgBusy(mid);
    try {
      const r = await generateScenePhoto(
        story,
        chat,
        mid,
        { name: profileRef.current.name, getToken: auth.getToken },
        cfg,
      );
      const key = newImgKey();
      const saved = await saveImg(key, r.dataUrl);
      const cur = chatsRef.current[id];
      const now = cur && cur.messages.find((m) => m.id === mid);
      if (!now) {
        // photo banate waqt wo message hat gaya
        dropImgs([key]);
      } else {
        const old = now.img;
        const next = setMsgImg(chatsRef.current, id, mid, key, r.prompt);
        chatsRef.current = next;
        setChats(next);
        if (old) dropImgs([old]);
        if (cfg.coins > 0) auth.spend(cfg.coins);
        toast(
          saved
            ? 'Photo ban gayi' + (r.hadRef ? '' : ' (reference photo nahi thi)')
            : 'Photo ban gayi, par bahut badi hai isliye app band karne ke baad nahi dikhegi',
        );
      }
    } catch (e: any) {
      toast('Photo nahi ban payi: ' + ((e && e.message) || e));
    }
    imgBusyRef.current = null;
    setImgBusy(null);
  };

  /// "Awaaz mein suno": dobara dabane par ruk jati hai (index.html ka speakMsg).
  const speakMsg = async (mid: string, text: string) => {
    if (speakingId === mid) {
      speakTok.current++;
      stopSpeech();
      setSpeakingId(null);
      return;
    }
    stopSpeech();
    const my = ++speakTok.current;
    setSpeakingId(mid);
    try {
      await speakText(text, {
        gender: infoRef.current.voiceGender,
        rate: Number(infoRef.current.voiceRate) || 1,
        onDone: () => {
          if (speakTok.current === my) setSpeakingId(null);
        },
        onError: () => {
          if (speakTok.current === my) {
            setSpeakingId(null);
            toast('Awaaz mein dikkat aayi');
          }
        },
      });
    } catch (e) {
      if (speakTok.current === my) {
        setSpeakingId(null);
        toast('Awaaz mein dikkat aayi');
      }
    }
  };

  // Chat se bahar jao to awaaz band
  useEffect(() => {
    speakTok.current++;
    stopSpeech();
    setSpeakingId(null);
  }, [openId]);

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
    dropImgs(imgKeysOf(chatsRef.current[id]));
    const next = resetChat(chatsRef.current, id);
    chatsRef.current = next;
    setChats(next);
    setErrors((e) => ({ ...e, [id]: null }));
    setUnread((u) => ({ ...u, [id]: 0 }));
    toast('Kahani restart ho gayi');
  };

  const deleteChat = (id: string) => {
    dropImgs(imgKeysOf(chatsRef.current[id]));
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

  const eraseAll = async () => {
    Object.keys(chatsRef.current).forEach((k) => dropImgs(imgKeysOf(chatsRef.current[k])));
    chatsRef.current = {};
    setChats({});
    saveChats({});
    setUnread({});
    setErrors({});
    if (auth.user) savePays(auth.user.uid, []);
    replacePro(DEFAULT_PROFILE);
    await auth.signOut();
    setOv([]);
    setOpenId(null);
    toast('Saara local data hata diya');
  };

  /// Poori profile badal do (Erase All Data ke liye)
  const replacePro = (p: Profile) => {
    setProfile(p);
    profileRef.current = p;
    saveProfile(p);
  };

  /// Profile me sirf diye hue hisse badlo (gender, janam tarikh, onboarded waghera bache rehte hain)
  const savePro = (p: Profile) => replacePro({ ...profileRef.current, ...p });

  const coins = auth.coins == null ? 0 : auth.coins;

  let screen: React.ReactNode;
  let showNav = true;
  const top = ov.length ? ov[ov.length - 1] : '';
  const booting = !auth.ready || !profileReady;
  if (booting) {
    // login aur profile padhte waqt chamakti hui khali (loading) screen
    screen = <SkeletonScreen />;
    showNav = false;
  } else if (!profile.onboarded) {
    screen = (
      <WelcomeScreen
        info={info}
        profile={profile}
        onFinish={(p) => {
          savePro(p);
          toast('Swagat hai, ' + p.name + '!');
        }}
        toast={toast}
      />
    );
    showNav = false;
  } else if (top === 'coins') {
    screen = (
      <CoinsScreen
        coins={auth.coins}
        info={info}
        profile={profile}
        buyFrom={buyFrom}
        onBack={goBack}
        onHome={() => {
          // Payment ki request chali gayi: saari beech ki screens hata kar seedha Home
          setOv([]);
          setOpenId(null);
          setNav('home');
        }}
        onHistory={() => pushOv('phist')}
        toast={toast}
      />
    );
    showNav = false;
  } else if (top === 'phist') {
    screen = <PurchaseHistoryScreen onBack={goBack} />;
    showNav = false;
  } else if (top === 'account') {
    screen = <AccountScreen profile={profile} info={info} onBack={goBack} onErase={eraseAll} />;
    showNav = false;
  } else if (top === 'profile') {
    screen = (
      <ProfileScreen
        info={info}
        profile={profile}
        onSaveProfile={savePro}
        stories={stories}
        chats={chats}
        coins={auth.coins}
        onBack={goBack}
        onCoins={toCoins}
        onHistory={() => pushOv('phist')}
        onAccount={() => pushOv('account')}
        onOpenChat={(st) => {
          setOv([]);
          open(st);
        }}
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
          coins: () => {
            setBuyFrom({ id: opened.id, title: opened.title });
            pushOv('coins');
          },
        }}
        toast={toast}
        onSend={(t) => sendMessage(opened.id, t)}
        onHints={() => fetchHints(opened.id)}
        onNext={() => nextStory(opened.id)}
        onContinue={(mid) => continueFrom(opened.id, mid)}
        onRegen={(mid) => regenFrom(opened.id, mid)}
        onSpeak={speakMsg}
        speakingId={speakingId}
        onPhoto={photoCfg ? (mid) => makePhoto(opened.id, mid) : undefined}
        look={look}
        imgBusyId={imgBusy}
        photoCost={photoCfg ? photoCfg.coins : undefined}
      />
    );
    showNav = false;
  } else if (nav === 'search') {
    screen = (
      <SearchScreen
        stories={stories}
        coins={coins}
        onOpen={open}
        onCoins={toCoins}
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
        refreshing={refreshing}
        onRefresh={async () => {
          await refresh();
          auth.refreshCoins();
        }}
        onOpen={open}
        onCoins={toCoins}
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
        onCoins={toCoins}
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
            setOv([]);
            setNav(k);
          }}
        />
      ) : null}
      {/* Loading screen: splash ke neeche bhi rehti hai (jab net hai), taaki splash gayab hote hi seedha loading dikhe, Home ki jhalak nahi */}
      {(!online && !offlineLong) || stage === 'loading' || (stage === 'splash' && startOnline.current) ? (
        <View style={[FILL, { backgroundColor: '#0d0d0d', zIndex: 8500, elevation: 8500, paddingTop: ins.top }]}>
          <SkeletonScreen />
        </View>
      ) : null}
      {stage === 'splash' && splash ? (
        <SplashPhotoScreen
          photo={splash.photo}
          name={String(splash.name || CONFIG.appName).toLowerCase()}
          ms={2500}
          onReady={hideNative}
          onDone={() => nextStage('splash')}
        />
      ) : null}
      {!online && offlineLong ? <OfflineScreen /> : null}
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
