import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useColors } from '../theme';
import type { Story } from '../types';
import { Coin } from './Chrome';
import { Sheet, SheetButton } from './Sheet';

// Poori screen bharne wala style (naye React Native me absoluteFillObject nahi milta, isliye seedha likha hai)
const FILL = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0 };

export const REPORT_REASONS = [
  'Inappropriate content',
  'Spam',
  'Bug ya error',
  'Kuch aur',
];

type Actions = {
  /// Kahani shuru se
  restart: () => void;
  /// Chat delete
  remove: () => void;
  /// Report bhejo (true = chala gaya)
  report: (reason: string, note: string) => Promise<boolean>;
  /// Share karo
  share: () => void;
  /// Coins kharidne ki screen kholo
  coins: () => void;
};

type Props = {
  open: boolean;
  onClose: () => void;
  story: Story;
  busy: boolean;
  actions: Actions;
  toast: (msg: string) => void;
};

type Which = null | 'guide' | 'report' | 'restart' | 'delete';

function Row({
  icon,
  label,
  onPress,
  danger,
  chevron,
  coin,
}: {
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  label: React.ReactNode;
  onPress: () => void;
  danger?: boolean;
  chevron?: boolean;
  coin?: boolean;
}) {
  const c = useColors();
  const color = danger ? '#ff5850' : c.text;
  return (
    <Pressable onPress={onPress} style={styles.row} accessibilityLabel={typeof label === 'string' ? label : undefined}>
      <View style={styles.ic}>
        {coin ? <Coin size={24} /> : icon ? <Ionicons name={icon} size={22} color={color} /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        {typeof label === 'string' ? (
          <Text style={[styles.rowT, { color }]}>{label}</Text>
        ) : (
          label
        )}
      </View>
      {chevron ? <Ionicons name="chevron-forward" size={20} color={c.muted} /> : null}
    </Pressable>
  );
}

/// Chat ke upar ke teen-dot ka menu: Replay, Play Guide, Report, Share, Delete Chat.
export function ChatMenu({ open, onClose, story, busy, actions, toast }: Props) {
  const c = useColors();
  const [which, setWhich] = useState<Which>(null);
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  // Replay ya Delete ke "haan" ke baad thodi der gol-gol ghumne wala, phir kaam
  const [working, setWorking] = useState<null | 'restart' | 'delete'>(null);
  const price = story.price > 0 ? story.price : 0;
  // Play Guide: creator ka likha guide pehle. Na ho to purana text (about, premise, sub).
  const guideText = story.guide || story.about || story.premise || story.sub || '';

  const pick = (w: Which) => {
    onClose();
    if ((w === 'restart' || w === 'delete') && busy) {
      toast('Jawab abhi likha ja raha hai, thodi der ruko');
      return;
    }
    setWhich(w);
  };
  const close = () => setWhich(null);
  // Ghumne wala chal raha ho to sheet band nahi hoti
  const closeSafe = () => {
    if (!working) close();
  };

  const run = (kind: 'restart' | 'delete', fn: () => void) => {
    if (working) return;
    setWorking(kind);
    setTimeout(() => {
      setWorking(null);
      close();
      fn();
    }, 1000);
  };

  const sendReport = async () => {
    if (sending) return;
    setSending(true);
    const ok = await actions.report(reason, note.trim());
    setSending(false);
    close();
    setNote('');
    toast(ok ? 'Report bhej diya, dhanyawad' : 'Report abhi nahi ja paya, thodi der baad try karo');
  };

  return (
    <>
      {open ? (
        <>
          <Pressable
            accessibilityLabel="Menu band karo"
            style={styles.backdrop}
            onPress={onClose}
          />
          <View style={[styles.menu, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Row icon="refresh" label="Replay" onPress={() => pick('restart')} />
            <Row icon="book-outline" label="Play Guide" onPress={() => pick('guide')} />
            <Row icon="flag-outline" label="Report" onPress={() => pick('report')} />
            <Row
              icon="share-social-outline"
              label="Share"
              onPress={() => {
                onClose();
                actions.share();
              }}
            />
            <View style={[styles.div, { backgroundColor: c.line }]} />
            <Row
              coin
              chevron
              label={
                <Text style={[styles.rowT, { color: c.text }]}>
                  {'This Story:\n'}
                  <Text style={{ fontWeight: '700' }}>{`${price}/Message`}</Text>
                </Text>
              }
              onPress={() => {
                onClose();
                actions.coins();
              }}
            />
            <View style={[styles.div, { backgroundColor: c.line }]} />
            <Row icon="trash-outline" danger label="Delete Chat" onPress={() => pick('delete')} />
          </View>
        </>
      ) : null}

      <Sheet visible={which === 'guide'} onClose={close} title="Play Guide">
        <View style={[styles.notice, { backgroundColor: c.surface2, borderColor: c.line }]}>
          <Text style={[styles.guideT, { color: c.text }]}>{guideText}</Text>
        </View>
        <View style={[styles.notice, { backgroundColor: c.surface2, borderColor: c.line }]}>
          <Text style={[styles.noticeT, { color: c.muted }]}>
            Apna message likh kar bhejo aur kahani aage badhao. Jawab ke liye har baar 10 coins lagte hain. Kahani shuru se khelni ho to menu me Replay dabao.
          </Text>
        </View>
        <SheetButton label="Theek hai" kind="ghost" onPress={close} />
      </Sheet>

      <Sheet
        visible={which === 'report'}
        onClose={close}
        title="Report"
        text="Is chat mein koi dikkat hai? Hume batao."
      >
        <Text style={[styles.label, { color: c.muted }]}>Reason</Text>
        <View style={styles.chips}>
          {REPORT_REASONS.map((r) => {
            const on = r === reason;
            return (
              <Pressable
                key={r}
                accessibilityLabel={r}
                onPress={() => setReason(r)}
                style={[
                  styles.chip,
                  { backgroundColor: on ? '#ff4d8d' : c.surface2 },
                ]}
              >
                <Text style={{ color: on ? '#1a0b12' : c.text, fontWeight: '600', fontSize: 14.5 }}>
                  {r}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.label, { color: c.muted, marginTop: 14 }]}>Details (optional)</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Thodi detail likho"
          placeholderTextColor={c.muted}
          multiline
          maxLength={500}
          style={[
            styles.note,
            { backgroundColor: c.surface, borderColor: c.line, color: c.text },
          ]}
        />
        <SheetButton
          label={sending ? 'Bhej raha hoon...' : 'Report bhejo'}
          onPress={sendReport}
          disabled={sending}
        />
        <SheetButton label="Cancel" kind="ghost" onPress={close} />
      </Sheet>

      <Sheet
        visible={which === 'restart'}
        onClose={closeSafe}
        title="Replay"
        text="Kahani shuru se start hogi. Purani chat hat jayegi. Aage badhein?"
      >
        <SheetButton
          label="Haan, shuru karo"
          loading={working === 'restart'}
          disabled={!!working}
          onPress={() => run('restart', actions.restart)}
        />
        <SheetButton label="Cancel" kind="ghost" disabled={!!working} onPress={close} />
      </Sheet>

      <Sheet
        visible={which === 'delete'}
        onClose={closeSafe}
        title="Delete Chat"
        text="Ye chat hamesha ke liye delete ho jayegi. Aage badhein?"
      >
        <SheetButton
          label="Delete karo"
          kind="danger"
          loading={working === 'delete'}
          disabled={!!working}
          onPress={() => run('delete', actions.remove)}
        />
        <SheetButton label="Cancel" kind="ghost" disabled={!!working} onPress={close} />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...FILL, zIndex: 29 },
  menu: {
    position: 'absolute',
    top: 64,
    right: 12,
    width: 250,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 6,
    zIndex: 30,
    elevation: 14,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 13, paddingHorizontal: 16 },
  ic: { width: 24, alignItems: 'center', justifyContent: 'center' },
  rowT: { fontSize: 16.5 },
  div: { height: 1, marginVertical: 4 },
  notice: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 10 },
  guideT: { fontSize: 16, lineHeight: 24 },
  noticeT: { fontSize: 13.5, lineHeight: 20 },
  label: { fontSize: 13, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: 99 },
  note: {
    minHeight: 84,
    maxHeight: 140,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    textAlignVertical: 'top',
    marginBottom: 6,
  },
});
