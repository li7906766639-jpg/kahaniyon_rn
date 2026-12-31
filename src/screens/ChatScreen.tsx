import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatMenu } from '../components/ChatMenu';
import { Coin } from '../components/Chrome';
import { Cover, CoverTitle } from '../components/Cover';
import { RichText } from '../components/RichText';
import { Sheet, SheetButton } from '../components/Sheet';
import { TypingDots } from '../components/TypingDots';
import { Chat, COIN_COST, MSG_MAX } from '../data/chats';
import { loadImg } from '../data/photoStore';
import { useColors } from '../theme';
import type { Story } from '../types';

type Props = {
  story: Story;
  chat: Chat | undefined;
  userName: string;
  /// AI jawab likh raha hai
  busy: boolean;
  /// network slow hone par dobara koshish chal rahi hai
  retrying: boolean;
  /// AI ka jawab na aaye to error ka message
  error: string | null;
  onBack: () => void;
  onRetry: () => void;
  /// Teen-dot menu ke kaam
  menuActions: {
    restart: () => void;
    remove: () => void;
    report: (reason: string, note: string) => Promise<boolean>;
    share: () => void;
    coins: () => void;
  };
  toast: (msg: string) => void;
  /// true = message le liya (box khali kar do), false = nahi liya (text waisa hi rahe)
  onSend: (text: string) => boolean;
  /// Suggestions (bulb): 3 chhote reply laao. Masla ho to error phenko.
  onHints: () => Promise<string[]>;
  /// "Kahani aage badhao" (suggestions wali list me)
  onNext: () => void;
  /// Aakhri AI message ke neeche: "Kahani aage badhao"
  onContinue: (mid: string) => void;
  /// Aakhri AI message ke neeche: "Dobara banao"
  onRegen: (mid: string) => void;
  /// Aakhri AI message ke neeche: "Awaaz mein suno" (jab tak nahi diya, button nahi dikhta)
  onSpeak?: (mid: string, text: string) => void;
  speakingId?: string | null;
  /// Camera button (scene ki photo). Jab tak nahi diya, button nahi dikhta.
  onPhoto?: (mid: string) => void;
  /// Jis message ki photo abhi ban rahi hai
  imgBusyId?: string | null;
  /// Ek scene ki photo ke coins. Ye ho (aur 0 se zyada) to photo se pehle poochha jata hai.
  photoCost?: number;
  /// Creator ke rang aur akshar ka size (app settings se). Na ho to app ke apne rang.
  look?: { ai?: string; aiText?: string; em?: string; user?: string; userText?: string; font?: number };
};

/// Kahani ki "About" wali card: photos ya poster, kahani ka text, kitne coin lagenge.
function AboutCard({ story, innerWidth }: { story: Story; innerWidth: number }) {
  const c = useColors();
  const shotW = Math.round(innerWidth * 0.46);
  const shotH = Math.round(shotW * 1.12);
  const imgs = story.images || [];
  return (
    <View style={[styles.about, { backgroundColor: c.surface, borderColor: c.line }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {imgs.length ? (
          imgs.map((u, i) => (
            <ExpoImage
              key={i}
              source={{ uri: u }}
              cachePolicy="memory-disk"
              contentFit="cover"
              transition={150}
              style={{
                width: shotW,
                height: shotH,
                borderRadius: 16,
                marginRight: 10,
                backgroundColor: c.surface2,
              }}
            />
          ))
        ) : (
          <Cover
            story={story}
            style={{
              width: shotW,
              height: shotH,
              borderRadius: 16,
              paddingVertical: 14,
              paddingHorizontal: 12,
            }}
          >
            <CoverTitle story={story} titleSize={26} subSize={12.5} />
          </Cover>
        )}
      </ScrollView>
      <Text style={[styles.h3, { color: c.text }]}>About story</Text>
      <Text style={[styles.aboutP, { color: c.text }]}>
        {story.about || story.premise || story.sub}
      </Text>
      <View style={[styles.price, { backgroundColor: c.surface2 }]}>
        <Coin size={26} />
        <Text style={[styles.priceT, { color: c.muted }]}>{`${COIN_COST}/message`}</Text>
      </View>
    </View>
  );
}

/// Message ke neeche scene ki photo (tap karo to bada dikhta hai).
function SceneImg({
  imgKey,
  width,
  prompt,
  onZoom,
}: {
  imgKey: string;
  width: number;
  prompt?: string;
  onZoom: (uri: string, prompt?: string) => void;
}) {
  const c = useColors();
  const [uri, setUri] = useState('');
  const [done, setDone] = useState(false);
  useEffect(() => {
    let alive = true;
    setDone(false);
    loadImg(imgKey).then((u) => {
      if (!alive) return;
      setUri(u);
      setDone(true);
    });
    return () => {
      alive = false;
    };
  }, [imgKey]);
  const h = Math.round((width * 4) / 3);
  if (!uri) {
    return (
      <View style={[styles.genph, { width, backgroundColor: c.surface, borderColor: c.line }]}>
        <Text style={{ color: c.muted, fontSize: 14, textAlign: 'center' }}>
          {done ? 'Ye photo ab phone me nahi mili. Camera dabakar dobara banao.' : 'Photo load ho rahi hai...'}
        </Text>
      </View>
    );
  }
  return (
    <Pressable accessibilityLabel="Photo bada karo" onPress={() => onZoom(uri, prompt)}>
      <Image
        source={{ uri }}
        resizeMode="cover"
        style={{ width, height: h, borderRadius: 16, backgroundColor: c.surface2 }}
      />
    </Pressable>
  );
}

export function ChatScreen({
  story,
  chat,
  userName,
  busy,
  retrying,
  error,
  onBack,
  onRetry,
  menuActions,
  toast,
  onSend,
  onHints,
  onNext,
  onContinue,
  onRegen,
  onSpeak,
  speakingId,
  onPhoto,
  imgBusyId,
  photoCost,
  look,
}: Props) {
  const c = useColors();
  const { width: W } = useWindowDimensions();
  const [text, setText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [tray, setTray] = useState<{ loading: boolean; items: string[] } | null>(null);
  const trayId = useRef(0);
  const scroller = useRef<ScrollView>(null);
  const [zoom, setZoom] = useState<{ uri: string; prompt: string } | null>(null);
  // Chat neeche se dikhe: pehli baar bina animation ke neeche, aur "neeche jao" button
  const stick = useRef(true); // neeche ke paas hain to naye message par neeche jao
  const [placed, setPlaced] = useState(false); // pehli baar neeche pahunch gaye
  const [showDown, setShowDown] = useState(false);

  const messages = chat ? chat.messages.filter((m) => !!m.t && !m.h) : [];
  // Aakhri AI message (sirf isi ke neeche aage badhao / dobara banao / awaaz ke button dikhte hain)
  let lastAiId: string | null = null;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].r === 'a') {
      lastAiId = messages[i].id;
      break;
    }
  }
  // Aakhri message aapka ho aur jawab na aaya ho (app band hua, net gaya) to dobara koshish ka option
  const lastRaw = chat && chat.messages.length ? chat.messages[chat.messages.length - 1] : null;
  const stalled = !busy && !error && !!lastRaw && lastRaw.r === 'u';
  const opening = (story.opening || '').replace(/\{user\}/g, userName);
  // Play Guide ka dashed box: sirf tab tak, jab tak user ne is chat me pehla message nahi bheja (Replay ke baad phir dikhega)
  const userStarted = messages.some((m) => m.r === 'u');
  const showGuide = !userStarted && !!story.guide && story.guide.trim().length > 0;
  const has = text.trim().length > 0;
  const picW = Math.round((W - 32) * 0.72);
  // Pehle message ki photo (creator ka "Pehle message ki photo") bubble ke andar, bubble ki chaudai ke hisaab se
  const openW = Math.round((W - 32) * 0.88) - 32;
  const openH = Math.round(openW * 1.25);

  // ---- Keyboard: message box hamesha keyboard ke theek upar rahe (har phone par) ----
  const ins = useSafeAreaInsets();
  const [kbH, setKbH] = useState(0);
  const kbRef = useRef(0);
  const fullH = useRef(0); // keyboard band hone par is screen ki poori unchai
  const [rootH, setRootH] = useState(0);
  useEffect(() => {
    const showEv = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEv = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const s = Keyboard.addListener(showEv, (e) => {
      kbRef.current = e.endCoordinates.height;
      setKbH(e.endCoordinates.height);
    });
    const h = Keyboard.addListener(hideEv, () => {
      kbRef.current = 0;
      setKbH(0);
    });
    return () => {
      s.remove();
      h.remove();
    };
  }, []);
  // Kuch phone khud screen chhoti kar dete hain (tab hume kuch nahi karna), kuch nahi karte (tab hum jagah banate hain)
  const shrunk = Math.max(0, fullH.current - rootH);
  const kbPad = Platform.OS === 'web' ? 0 : Math.max(0, kbH - shrunk);

  // ---- Photo banane se pehle poochho ----
  const [askPhoto, setAskPhoto] = useState<string | null>(null);

  // ---- Message copy: kisi bhi message par der tak dabao ----
  const [copyText, setCopyText] = useState<string | null>(null);
  const doCopy = async () => {
    const txt = (copyText || '').replace(/\*/g, '').replace(/[ \t]+\n/g, '\n').trim();
    setCopyText(null);
    try {
      await Clipboard.setStringAsync(txt);
      toast('Message copy ho gaya');
    } catch (e) {
      toast('Copy nahi ho paya');
    }
  };
  // Creator ke chune hue rang (sahi #rrggbb ho tabhi), nahi to app ke apne rang
  const hex = (v?: string): string => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v) : '');
  const aiBg = hex(look && look.ai) || c.ai;
  const aiTx = hex(look && look.aiText) || c.aiText;
  const emC = hex(look && look.em) || c.em;
  const userBg = hex(look && look.user) || c.red;
  const userTx = hex(look && look.userText) || '#fff';
  const fsz = look && look.font && look.font >= 12 && look.font <= 26 ? Math.round(look.font) : 17;
  const bubFont = { fontSize: fsz, lineHeight: Math.round(fsz * 1.53) };
  const canSend = has && !busy;
  // Story (roleplay nahi) me 'typing' ke teen dot beech me dikhte hain
  const isStoryChat = /\bstory\b/i.test(story.genre || '');

  // Kabhi bhi chat chhupi na reh jaye (zaroori nahi, bas safety)
  useEffect(() => {
    const t = setTimeout(() => setPlaced(true), 700);
    return () => clearTimeout(t);
  }, []);

  // Naya message aaye to neeche jao (agar aap upar padh rahe ho to nahi; aap khud bhejo to hamesha)
  useEffect(() => {
    if (!placed) return;
    const last = messages.length ? messages[messages.length - 1] : null;
    if (last && last.r === 'u') stick.current = true;
    const t = setTimeout(() => {
      if (stick.current && scroller.current) scroller.current.scrollToEnd({ animated: false });
    }, 60);
    return () => clearTimeout(t);
  }, [messages.length, busy, error, placed]); // eslint-disable-line react-hooks/exhaustive-deps

  const onScrollMsgs = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const m = e.nativeEvent;
    const dist = m.contentSize.height - (m.contentOffset.y + m.layoutMeasurement.height);
    stick.current = dist < 140;
    setShowDown(dist > 260);
  };

  const onMsgsSize = () => {
    if (!placed) {
      // pehli baar: seedha neeche, bina animation ke
      if (scroller.current) scroller.current.scrollToEnd({ animated: false });
      setTimeout(() => setPlaced(true), 50);
      return;
    }
    if (stick.current && scroller.current) scroller.current.scrollToEnd({ animated: false });
  };

  const goDown = () => {
    stick.current = true;
    setShowDown(false);
    if (scroller.current) scroller.current.scrollToEnd({ animated: true });
  };

  const send = () => {
    if (!canSend) return;
    if (onSend(text)) {
      setText('');
      trayId.current++;
      setTray(null);
    }
  };

  const openHints = async () => {
    if (busy) return;
    if (tray) {
      if (!tray.loading) {
        trayId.current++;
        setTray(null);
      }
      return;
    }
    const my = ++trayId.current;
    setTray({ loading: true, items: [] });
    try {
      const items = await onHints();
      if (trayId.current === my) setTray({ loading: false, items });
    } catch (e: any) {
      if (trayId.current === my) setTray(null);
      toast((e && e.message) || 'Suggestions nahi aa paye.');
    }
  };

  // AI jawab likhna shuru kare to suggestions band
  useEffect(() => {
    if (busy) {
      trayId.current++;
      setTray(null);
    }
  }, [busy]);

  return (
    <View
      style={{ flex: 1, backgroundColor: c.bg, paddingBottom: kbPad }}
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        setRootH(h);
        if (kbRef.current === 0) fullH.current = h;
      }}
    >
      {/* upar ki bar */}
      <View style={[styles.head, { backgroundColor: c.bar, borderBottomColor: c.line }]}>
        <Pressable accessibilityLabel="Wapas" onPress={onBack} style={styles.back}>
          <Ionicons name="arrow-back" size={26} color={c.text} />
        </Pressable>
        <View style={styles.hav}>
          <Cover
            story={story}
            kind="avatar"
            symStyle="avatar"
            style={styles.havCover}
          />
          <View style={[styles.dot, { borderColor: c.bar }]} />
        </View>
        <View style={styles.who}>
          <Text numberOfLines={1} style={[styles.whoB, { color: c.text }]}>
            {story.title}
          </Text>
          <Text numberOfLines={1} style={[styles.whoS, { color: c.muted }]}>
            {`${/\bstory\b/i.test(story.genre || '') ? 'Story' : 'Roleplay'} · ${story.hero}`}
          </Text>
        </View>
        <Pressable
          accessibilityLabel="Menu"
          onPress={() => setMenuOpen(!menuOpen)}
          style={styles.back}
        >
          <Ionicons name="ellipsis-vertical" size={24} color={c.text} />
        </Pressable>
      </View>

      {/* messages */}
      <View style={{ flex: 1 }}>
      <ScrollView
        ref={scroller}
        style={{ flex: 1, opacity: placed ? 1 : 0 }}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        onScroll={onScrollMsgs}
        scrollEventThrottle={64}
        onContentSizeChange={onMsgsSize}
      >
        <Text style={[styles.pw, { color: c.muted }]}>Powered by AI</Text>
        <AboutCard story={story} innerWidth={W - 32 - 28} />
        {opening.trim() || story.openImage ? (
          <View style={styles.row}>
            <Pressable onLongPress={() => setCopyText(opening)} delayLongPress={350} style={[styles.bub, styles.bubA, { backgroundColor: aiBg }]}>
              {story.openImage ? (
                <View style={{ marginBottom: opening.trim() ? 10 : 0 }}>
                  <ExpoImage
                    source={{ uri: story.openImage }}
                    cachePolicy="memory-disk"
                    contentFit="cover"
                    transition={150}
                    style={{ width: openW, height: openH, borderRadius: 14, backgroundColor: c.surface2 }}
                  />
                </View>
              ) : null}
              {opening.trim() ? (
                <RichText
                  text={opening}
                  style={[styles.bubT, bubFont, { color: aiTx }]}
                  emStyle={{ color: emC }}
                />
              ) : null}
            </Pressable>
          </View>
        ) : null}
        {showGuide ? (
          <View style={styles.guideBox}>
            <View style={styles.guideHead}>
              <Ionicons name="book-outline" size={18} color="#f59e0b" />
              <Text style={styles.guideTitle}>Play Guide</Text>
            </View>
            <Text style={[styles.guideT, { color: c.text }]}>{story.guide}</Text>
          </View>
        ) : null}
        {messages.map((m) =>
          m.r === 'u' ? (
            <View key={m.id} style={[styles.row, styles.rowU]}>
              <Pressable onLongPress={() => setCopyText(m.t)} delayLongPress={350} style={[styles.bub, styles.bubU, { backgroundColor: userBg }]}>
                <RichText
                  text={m.t}
                  style={[styles.bubT, bubFont, { color: userTx }]}
                  emStyle={{ opacity: 0.7 }}
                />
              </Pressable>
            </View>
          ) : (
            <React.Fragment key={m.id}>
              <View style={styles.row}>
                <Pressable onLongPress={() => setCopyText(m.t)} delayLongPress={350} style={[styles.bub, styles.bubA, { backgroundColor: aiBg }]}>
                  <RichText
                    text={m.t}
                    style={[styles.bubT, bubFont, { color: aiTx }]}
                    emStyle={{ color: emC }}
                  />
                </Pressable>
              </View>
              {imgBusyId === m.id ? (
                <View style={[styles.genph, { width: picW, backgroundColor: c.surface, borderColor: c.line }]}>
                  <ActivityIndicator color={c.muted} />
                  <Text style={{ color: c.muted, fontSize: 14, marginTop: 8 }}>
                    Scene ki photo ban rahi hai...
                  </Text>
                </View>
              ) : m.img ? (
                <SceneImg
                  imgKey={m.img}
                  width={picW}
                  prompt={m.imgPrompt}
                  onZoom={(u, pr) => setZoom({ uri: u, prompt: pr || '' })}
                />
              ) : null}
              {m.id === lastAiId && !busy ? (
                <View style={styles.acts}>
                  <Pressable
                    accessibilityLabel="Kahani aage badhao"
                    onPress={() => onContinue(m.id)}
                    style={styles.actBtn}
                  >
                    <Ionicons name="play-forward" size={19} color={c.muted} />
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Dobara banao"
                    onPress={() => onRegen(m.id)}
                    style={styles.actBtn}
                  >
                    <Ionicons name="refresh" size={20} color={c.muted} />
                  </Pressable>
                  {onSpeak ? (
                    <Pressable
                      accessibilityLabel="Awaaz mein suno"
                      onPress={() => onSpeak(m.id, m.t)}
                      style={styles.actBtn}
                    >
                      <Ionicons
                        name={speakingId === m.id ? 'volume-high' : 'volume-high-outline'}
                        size={20}
                        color={speakingId === m.id ? c.red : c.muted}
                      />
                    </Pressable>
                  ) : null}
                  {onPhoto ? (
                    <Pressable
                      accessibilityLabel={m.img ? 'Photo dobara banao' : 'Is scene ki photo banao'}
                      onPress={() => {
                        if (photoCost && photoCost > 0) setAskPhoto(m.id);
                        else onPhoto(m.id);
                      }}
                      disabled={!!imgBusyId}
                      style={[styles.actBtn, imgBusyId ? { opacity: 0.4 } : null]}
                    >
                      <Ionicons
                        name={m.img ? 'camera' : 'camera-outline'}
                        size={21}
                        color={m.img ? c.red : c.muted}
                      />
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </React.Fragment>
          ),
        )}
        {busy ? (
          <View style={[styles.row, isStoryChat && { justifyContent: 'center' }]}>
            <View style={styles.typingWrap}>
              <TypingDots color={c.muted} />
              {retrying ? (
                <Text style={{ color: c.muted, fontSize: 13, marginTop: 4 }}>
                  Network slow hai, dobara koshish ho rahi hai...
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}
        {(error || stalled) && !busy ? (
          <View style={styles.row}>
            <View
              style={[
                styles.bub,
                styles.bubA,
                { backgroundColor: c.surface, borderColor: c.red, borderWidth: 1 },
              ]}
            >
              <Text style={{ color: c.text, fontSize: 15, lineHeight: 22 }}>
                {error || 'Jawab abhi tak nahi aaya. Dobara koshish karo.'}
              </Text>
              <Pressable
                accessibilityLabel="Dobara koshish karo"
                onPress={onRetry}
                style={[styles.retry, { backgroundColor: c.surface2 }]}
              >
                <Text style={{ color: c.text, fontWeight: '600', fontSize: 15 }}>
                  Dobara koshish karo
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </ScrollView>
      {showDown && placed ? (
        <Pressable
          accessibilityLabel="Neeche jao"
          onPress={goDown}
          style={[styles.downBtn, { backgroundColor: c.surface, borderColor: c.line }]}
        >
          <Ionicons name="arrow-down" size={22} color={c.text} />
        </Pressable>
      ) : null}
      </View>

      {/* neeche ka message box */}
      <View style={[styles.composer, { backgroundColor: c.bg, paddingBottom: kbPad > 0 ? 8 : 10 + ins.bottom }]}>
        {tray ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.tray}
            contentContainerStyle={styles.trayRow}
          >
            {tray.loading ? (
              <Text style={{ color: c.muted, fontSize: 14, paddingVertical: 6 }}>
                Suggestions soch raha hai...
              </Text>
            ) : (
              <>
                {tray.items.map((x, i) => (
                  <Pressable
                    key={i}
                    accessibilityLabel={'Suggestion ' + (i + 1)}
                    onPress={() => {
                      setText(x.slice(0, MSG_MAX));
                      trayId.current++;
                      setTray(null);
                    }}
                    style={[
                      styles.chip,
                      { backgroundColor: c.surface, borderColor: c.line, maxWidth: W * 0.78 },
                    ]}
                  >
                    <RichText
                      text={x}
                      style={{ color: c.text, fontSize: 15, fontWeight: '500' }}
                      emStyle={{ color: emC }}
                    />
                  </Pressable>
                ))}
                <Pressable
                  accessibilityLabel="Kahani aage badhao"
                  onPress={() => {
                    trayId.current++;
                    setTray(null);
                    onNext();
                  }}
                  style={[styles.chip, { backgroundColor: c.red, borderColor: c.red }]}
                >
                  <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>
                    Kahani aage badhao
                  </Text>
                </Pressable>
              </>
            )}
          </ScrollView>
        ) : null}
        <View style={styles.inputRow}>
          <View style={[styles.pill, { backgroundColor: c.surface2 }]}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Apna message likho"
              placeholderTextColor={c.muted}
              multiline
              maxLength={MSG_MAX}
              style={[styles.input, { color: c.text }]}
            />
            <Pressable
              accessibilityLabel="Suggestions"
              onPress={openHints}
              style={styles.bulb}
            >
              <Ionicons
                name={tray ? 'bulb' : 'bulb-outline'}
                size={24}
                color={tray ? c.gold : c.muted}
              />
            </Pressable>
          </View>
          <Pressable
            accessibilityLabel={has ? 'Bhejo' : 'Bolkar likho'}
            onPress={send}
            disabled={!canSend}
            style={[
              styles.round,
              { backgroundColor: canSend ? c.red : c.surface2 },
            ]}
          >
            <Ionicons
              name={has ? 'send' : 'mic'}
              size={22}
              color={canSend ? '#fff' : c.muted}
            />
          </Pressable>
        </View>
      </View>

      <Modal visible={!!zoom} transparent animationType="fade" onRequestClose={() => setZoom(null)}>
        <Pressable style={styles.zoomBg} onPress={() => setZoom(null)}>
          {zoom ? (
            <>
              <Image source={{ uri: zoom.uri }} resizeMode="contain" style={{ width: '100%', flex: 1 }} />
              {zoom.prompt ? (
                <View style={styles.zoomPrompt}>
                  <Text selectable style={styles.zoomPromptT}>
                    {'Prompt: ' + zoom.prompt}
                  </Text>
                </View>
              ) : null}
            </>
          ) : null}
        </Pressable>
      </Modal>

      <Modal visible={!!askPhoto} transparent animationType="fade" onRequestClose={() => setAskPhoto(null)}>
        <View style={styles.askBg}>
          <View style={[styles.askCard, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Text style={[styles.askT, { color: c.text }]}>Scene ki photo banao?</Text>
            <Text style={[styles.askP, { color: c.muted }]}>
              {'Is photo ke liye ' + (photoCost || 0) + ' coins lagenge. Photo ban jaye tabhi coins kat\u2019te hain.'}
            </Text>
            <View style={styles.askRow}>
              <Pressable
                accessibilityLabel="Cancel"
                onPress={() => setAskPhoto(null)}
                style={[styles.askBtn, { backgroundColor: c.surface2 }]}
              >
                <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityLabel="OK, photo banao"
                onPress={() => {
                  const id = askPhoto;
                  setAskPhoto(null);
                  if (id && onPhoto) onPhoto(id);
                }}
                style={[styles.askBtn, { backgroundColor: c.red }]}
              >
                <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>OK</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Sheet
        visible={copyText !== null}
        onClose={() => setCopyText(null)}
        title="Message"
        text={
          copyText
            ? copyText.replace(/\*/g, '').trim().slice(0, 160) + (copyText.length > 160 ? '...' : '')
            : ''
        }
      >
        <SheetButton label="Copy karo" onPress={doCopy} />
        <SheetButton label="Cancel" kind="ghost" onPress={() => setCopyText(null)} />
      </Sheet>

      <ChatMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        story={story}
        busy={busy}
        actions={menuActions}
        toast={toast}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  hav: { width: 46, height: 46 },
  havCover: { width: 46, height: 46, borderRadius: 23 },
  dot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#22c55e',
    borderWidth: 2,
  },
  who: { flex: 1, minWidth: 0, paddingLeft: 2 },
  whoB: { fontSize: 18, fontWeight: '700' },
  whoS: { fontSize: 14 },
  body: { padding: 16, gap: 12, paddingBottom: 20 },
  pw: { textAlign: 'center', fontSize: 16 },
  about: { borderWidth: 1, borderRadius: 22, padding: 14 },
  h3: { marginTop: 16, marginHorizontal: 6, marginBottom: 4, fontSize: 22, fontWeight: '600' },
  aboutP: { marginHorizontal: 6, fontSize: 18, lineHeight: 27 },
  price: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
    marginBottom: 4,
    paddingVertical: 8,
    paddingLeft: 12,
    paddingRight: 22,
    borderRadius: 99,
  },
  priceT: { fontSize: 18 },
  row: { flexDirection: 'row' },
  typingWrap: { paddingVertical: 6, paddingHorizontal: 4 },
  guideBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#e08a2e',
    borderRadius: 16,
    padding: 14,
    marginTop: 4,
  },
  guideHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  guideTitle: { fontSize: 16, fontWeight: '700', color: '#f59e0b' },
  guideT: { fontSize: 15, lineHeight: 22 },
  rowU: { justifyContent: 'flex-end' },
  bub: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: 20 },
  bubA: { maxWidth: '88%', borderBottomLeftRadius: 8 },
  bubU: { maxWidth: '82%', borderBottomRightRadius: 8 },
  bubT: { fontSize: 17, lineHeight: 26 },
  bubTyping: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, borderBottomLeftRadius: 8, alignSelf: 'flex-start' },
  acts: { flexDirection: 'row', gap: 4, marginTop: -6, marginLeft: 4 },
  actBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  genph: {
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 28,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomPrompt: { width: '100%', maxHeight: '36%', padding: 14, backgroundColor: 'rgba(0,0,0,0.78)' },
  zoomPromptT: { color: '#d8d8d8', fontSize: 12.5, lineHeight: 18 },
  zoomBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)', alignItems: 'center', justifyContent: 'center' },
  downBtn: {
    position: 'absolute',
    right: 14,
    bottom: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
  askBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 28 },
  askCard: { width: '100%', maxWidth: 360, borderRadius: 22, borderWidth: 1, padding: 22 },
  askT: { fontSize: 20, fontWeight: '700' },
  askP: { fontSize: 15.5, lineHeight: 22, marginTop: 10 },
  askRow: { flexDirection: 'row', gap: 12, marginTop: 20 },
  askBtn: { flex: 1, height: 48, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  composer: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 10 },
  retry: { alignSelf: 'flex-start', marginTop: 12, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 99 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  pill: {
    flex: 1,
    minWidth: 0,
    borderRadius: 27,
    paddingLeft: 20,
    paddingRight: 4,
    flexDirection: 'row',
    alignItems: 'flex-end',
    minHeight: 54,
  },
  input: { flex: 1, minWidth: 0, fontSize: 17, paddingVertical: 14, maxHeight: 120 },
  bulb: { width: 46, height: 54, alignItems: 'center', justifyContent: 'center' },
  tray: { flexGrow: 0, marginBottom: 8 },
  trayRow: { gap: 8, alignItems: 'center', paddingVertical: 2 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 99, borderWidth: 1 },
  round: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
