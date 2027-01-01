import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import type { AppInfo } from '../data/appInfo';
import { pickAvatar } from '../data/avatar';
import { ChatMap, continueList } from '../data/chats';
import { LegalKey, legalOf, waLink } from '../data/links';
import { phoneOk, Profile } from '../data/profile';
import { useColors } from '../theme';
import type { Story } from '../types';
import { Cover } from './Cover';
import { Sheet, SheetButton } from './Sheet';

export type SheetKey = null | 'details' | 'history' | 'support' | 'faq' | LegalKey;

const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dm = (ts: number): string => {
  const d = new Date(ts);
  return d.getDate() + ' ' + MN[d.getMonth()];
};

/// Profile Details wali sheet: keyboard khulne par ye poori sheet upar uthti hai, taaki input chhupe nahi.
function DetailsShell({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const c = useColors();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.panel, { backgroundColor: c.bg, borderColor: c.line }]}>
          <View style={styles.grab} />
          <View style={styles.head}>
            <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>
              {title}
            </Text>
            <Pressable accessibilityLabel="Band karo" onPress={onClose} style={styles.x}>
              <Ionicons name="close" size={24} color={c.muted} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const RED = '#ff6b5e';

/// Terms / Privacy / Refund. Hindi aur English dono (agar English hai).
export function LegalSheet({
  which,
  info,
  onClose,
}: {
  which: LegalKey | null;
  info: AppInfo;
  onClose: () => void;
}) {
  const c = useColors();
  const [en, setEn] = useState(false);
  useEffect(() => {
    setEn(false);
  }, [which]);
  const doc = which ? legalOf(info, which) : null;
  return (
    <Sheet visible={!!doc} onClose={onClose} title={doc ? doc.title : ''}>
      {doc && doc.en ? (
        <SheetButton
          label={en ? 'Hindi me padho' : 'Read in English'}
          kind="ghost"
          onPress={() => setEn(!en)}
        />
      ) : null}
      <Text style={[styles.legal, { color: c.muted }]}>
        {doc ? (en && doc.en ? doc.en : doc.hi) : ''}
      </Text>
      <SheetButton label="Band karo" kind="ghost" onPress={onClose} />
    </Sheet>
  );
}

type Props = {
  which: SheetKey;
  onClose: () => void;
  info: AppInfo;
  profile: Profile;
  onSaveProfile: (p: Profile) => void;
  stories: Story[];
  chats: ChatMap;
  onOpenChat: (s: Story) => void;
  toast: (m: string) => void;
};

/// Profile ke saare chhote sheets: Profile Details, Message History, Support, FAQ, Policies.
export function ProfileSheets(p: Props) {
  const c = useColors();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatar, setAvatar] = useState('');
  const [faqOpen, setFaqOpen] = useState(-1);
  const scroller = useRef<ScrollView>(null);

  useEffect(() => {
    if (p.which === 'details') {
      setName(p.profile.name === 'Tum' ? '' : p.profile.name);
      setPhone(p.profile.phone);
      setAvatar(p.profile.avatar);
    }
    if (p.which === 'faq') setFaqOpen(-1);
  }, [p.which]); // eslint-disable-line react-hooks/exhaustive-deps

  const choosePhoto = async () => {
    try {
      const a = await pickAvatar();
      if (a) setAvatar(a);
    } catch (e: any) {
      p.toast(
        e && e.message === 'PHOTO_TOO_BIG'
          ? 'Photo bahut badi hai, chhoti photo chuno'
          : 'Photo nahi mil payi, dobara try karo',
      );
    }
  };

  const save = () => {
    if (name.trim().length < 2) {
      p.toast('Apna naam daalo');
      return;
    }
    if (!phoneOk(phone)) {
      p.toast('Sahi phone number daalo (10 ank)');
      return;
    }
    p.onSaveProfile({ name: name.trim(), phone: phone.trim(), avatar });
    p.toast('Save ho gaya');
    p.onClose();
  };

  const field = [styles.input, { backgroundColor: c.surface, borderColor: c.line, color: c.text }];

  const list = continueList(p.stories, p.chats);
  const wa = waLink(p.info.whatsapp);

  return (
    <>
      <DetailsShell visible={p.which === 'details'} title="Profile Details" onClose={p.onClose}>
        <View style={styles.avRow}>
          <View style={[styles.av, { borderColor: c.gold, backgroundColor: c.surface2 }]}>
            {avatar ? (
              <Image source={{ uri: avatar }} style={styles.avImg} />
            ) : (
              <Ionicons name="person" size={38} color={c.gold} />
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
            <Pressable onPress={choosePhoto} style={[styles.small, { backgroundColor: c.surface2 }]}>
              <Text style={[styles.smallT, { color: c.text }]}>Photo badlo</Text>
            </Pressable>
            {avatar ? (
              <Pressable onPress={() => setAvatar('')} style={[styles.small, { backgroundColor: c.surface2 }]}>
                <Text style={[styles.smallT, { color: c.text }]}>Photo hatao</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
        <TextInput
          value={name}
          onChangeText={setName}
          onFocus={() => setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 250)}
          placeholder="Aapka naam (kahani me yahi naam)"
          placeholderTextColor={c.muted}
          style={field}
        />
        <TextInput
          value={phone}
          onChangeText={setPhone}
          onFocus={() => setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 250)}
          placeholder="Phone number (10 ank)"
          placeholderTextColor={c.muted}
          keyboardType="phone-pad"
          style={field}
        />
        <SheetButton label="Save karo" onPress={save} />
        <SheetButton label="Band karo" kind="ghost" onPress={p.onClose} />
      </DetailsShell>

      <Sheet visible={p.which === 'history'} onClose={p.onClose} title="Message History">
        {list.length ? (
          list.map((s) => {
            const ch = p.chats[s.id];
            const n = ch.messages.filter((m) => !m.h).length;
            return (
              <Pressable
                key={s.id}
                accessibilityLabel={s.title}
                onPress={() => {
                  p.onClose();
                  p.onOpenChat(s);
                }}
                style={[styles.hrow, { borderBottomColor: c.line }]}
              >
                <Cover story={s} kind="avatar" symStyle="avatar" style={styles.hav} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={[styles.ht, { color: c.text }]}>
                    {s.title}
                  </Text>
                  <Text numberOfLines={1} style={[styles.hs, { color: c.muted }]}>
                    {n + (n === 1 ? ' message' : ' messages') + ' \u00B7 ' + dm(ch.updated)}
                  </Text>
                </View>
              </Pressable>
            );
          })
        ) : (
          <Text style={[styles.empty, { color: c.muted }]}>Abhi koi chat nahi hai.</Text>
        )}
        <SheetButton label="Band karo" kind="ghost" onPress={p.onClose} />
      </Sheet>

      <Sheet
        visible={p.which === 'support'}
        onClose={p.onClose}
        title="Support"
        text="Koi dikkat ho ya sawaal ho, hume batao."
      >
        {p.info.supportEmail ? (
          <Pressable
            onPress={() => Linking.openURL('mailto:' + p.info.supportEmail).catch(() => {})}
            style={[styles.link, { backgroundColor: c.surface2 }]}
          >
            <Text style={[styles.linkT, { color: c.text }]}>
              {'Email par likho \u2014 ' + p.info.supportEmail}
            </Text>
          </Pressable>
        ) : null}
        {wa ? (
          <Pressable
            onPress={() => Linking.openURL(wa).catch(() => {})}
            style={[styles.link, { backgroundColor: c.surface2 }]}
          >
            <Text style={[styles.linkT, { color: c.text }]}>WhatsApp par baat karo</Text>
          </Pressable>
        ) : null}
        {!p.info.supportEmail && !wa ? (
          <Text style={[styles.empty, { color: c.muted }]}>Support ki jaankari abhi nahi hai.</Text>
        ) : null}
        <SheetButton label="Band karo" kind="ghost" onPress={p.onClose} />
      </Sheet>

      <Sheet visible={p.which === 'faq'} onClose={p.onClose} title="FAQ">
        {p.info.faq.map((qa, i) => (
          <Pressable
            key={i}
            accessibilityLabel={qa[0]}
            onPress={() => setFaqOpen(faqOpen === i ? -1 : i)}
            style={[styles.faq, { borderBottomColor: c.line }]}
          >
            <View style={styles.faqQ}>
              <Text style={[styles.faqQT, { color: c.text }]}>{qa[0]}</Text>
              <Ionicons
                name={faqOpen === i ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={c.muted}
              />
            </View>
            {faqOpen === i ? <Text style={[styles.faqA, { color: c.muted }]}>{qa[1]}</Text> : null}
          </Pressable>
        ))}
        <SheetButton label="Band karo" kind="ghost" onPress={p.onClose} />
      </Sheet>

      <LegalSheet
        which={p.which === 'tos' || p.which === 'privacy' || p.which === 'refund' ? p.which : null}
        info={p.info}
        onClose={p.onClose}
      />
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  panel: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingTop: 10,
    paddingHorizontal: 20,
    paddingBottom: 24,
    maxHeight: '92%',
  },
  grab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#3a3a44', marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  title: { flex: 1, fontSize: 22, fontWeight: '700', paddingRight: 8 },
  x: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  body: { paddingBottom: 12 },
  legal: { fontSize: 14.5, lineHeight: 22, marginVertical: 10 },
  avRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 16 },
  av: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avImg: { width: 84, height: 84 },
  small: { height: 40, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  smallT: { fontSize: 15, fontWeight: '600' },
  input: {
    height: 52,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 17,
    marginBottom: 12,
  },
  hrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  hav: { width: 46, height: 46, borderRadius: 23 },
  ht: { fontSize: 16.5, fontWeight: '600' },
  hs: { fontSize: 13.5 },
  empty: { fontSize: 15, paddingVertical: 10 },
  link: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, marginBottom: 10 },
  linkT: { fontSize: 16, fontWeight: '600' },
  faq: { paddingVertical: 13, borderBottomWidth: 1 },
  faqQ: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  faqQT: { flex: 1, fontSize: 16, fontWeight: '600' },
  faqA: { fontSize: 15, lineHeight: 22, marginTop: 8 },
});
