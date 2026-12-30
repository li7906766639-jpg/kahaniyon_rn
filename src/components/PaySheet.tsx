import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import type { AppInfo } from '../data/appInfo';
import { cleanUtr, fmtC, Pack, upiLink } from '../data/coins';
import { waLink } from '../data/links';
import { submitPayment } from '../data/payments';
import type { Profile } from '../data/profile';
import { useColors } from '../theme';
import { QrCode } from './QrCode';
import { SheetButton } from './Sheet';

type Props = {
  pack: Pack | null;
  info: AppInfo;
  user: { uid: string; email: string } | null;
  profile: Profile;
  buyFrom: { id: string; title: string } | null;
  getToken: () => Promise<string | null>;
  onClose: () => void;
  /// Request chali gayi, ab seedha Home screen par jao
  onHome: () => void;
  toast: (m: string) => void;
};

const RED = '#ff6b5e';

/// Apni hi sheet: keyboard khulne par ye poori sheet upar uthti hai, taaki UTR wala box chhupe nahi.
function PaySheetShell({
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

/// UPI se payment: QR, UPI app ka button, UTR likhne ki jagah.
/// Saare sandesh (galti ya safalta) sheet ke andar hi dikhte hain, kyunki toast sheet ke peeche chhup jata hai.
export function PaySheet({ pack, info, user, profile, buyFrom, getToken, onClose, onHome, toast }: Props) {
  const c = useColors();
  const { width: W } = useWindowDimensions();
  const [utr, setUtr] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');
  // Request chali gayi to ye bhar jata hai aur "Request bhej di gayi" wala roop dikhta hai
  const [sentUtr, setSentUtr] = useState('');
  const [sentPack, setSentPack] = useState<Pack | null>(null);
  const scroller = useRef<ScrollView>(null);
  const upi = String(info.upiId || '').trim();

  // Sheet band hone par sab saaf, taaki agli baar naya shuru ho
  useEffect(() => {
    if (!pack) {
      setUtr('');
      setErr('');
      setSentUtr('');
      setSentPack(null);
      setSending(false);
    }
  }, [pack]);

  if (!pack) return null;
  const pk: Pack = pack;
  const title = fmtC(pk.coins) + ' Coins \u2014 \u20B9' + pk.price;

  const goHome = () => {
    setSentUtr('');
    setSentPack(null);
    setErr('');
    onHome();
  };

  // ---------- Request chali gayi ----------
  if (sentUtr && sentPack) {
    const sp = sentPack;
    const msg =
      'Namaste, maine ' +
      fmtC(sp.coins) +
      ' coins (Rs ' +
      sp.price +
      ') ka payment kiya hai. UTR: ' +
      sentUtr +
      '. Kripya jaldi coins jod dijiye.';
    const wa = waLink(info.whatsapp);
    const waUrl = wa ? wa + (wa.indexOf('?') >= 0 ? '&' : '?') + 'text=' + encodeURIComponent(msg) : '';
    const mail = String(info.supportEmail || '').trim();
    const mailUrl = mail
      ? 'mailto:' + mail + '?subject=' + encodeURIComponent('Coins payment: ' + sentUtr) + '&body=' + encodeURIComponent(msg)
      : '';
    const hasContact = !!(waUrl || mailUrl);
    return (
      <PaySheetShell visible title="Request bhej di gayi" onClose={goHome}>
        <Text style={[styles.hint, { color: c.muted }]}>
          Aapke paise check hone ke baad coins mil jayenge. Jaldi coins lene ke liye sampark karo.
        </Text>
        <View style={styles.okRow}>
          <Ionicons name="checkmark-circle" size={56} color="#22c55e" />
        </View>
        {err ? <Text style={[styles.err, { color: RED }]}>{err}</Text> : null}
        {waUrl ? (
          <SheetButton
            label="WhatsApp par sampark karo"
            onPress={() => {
              setErr('');
              Linking.openURL(waUrl).catch(() => setErr('WhatsApp nahi khul paya.'));
            }}
          />
        ) : null}
        {mailUrl ? (
          <SheetButton
            label="Email se sampark karo"
            kind={waUrl ? 'ghost' : 'primary'}
            onPress={() => {
              setErr('');
              Linking.openURL(mailUrl).catch(() => setErr('Email app nahi khuli.'));
            }}
          />
        ) : null}
        <SheetButton label="Home par jao" kind={hasContact ? 'ghost' : 'primary'} onPress={goHome} />
      </PaySheetShell>
    );
  }

  if (!upi) {
    return (
      <PaySheetShell visible title={title} onClose={onClose}>
        <Text style={[styles.hint, { color: c.muted }]}>Payment abhi chalu nahi hai. Thodi der baad dobara aana.</Text>
        <SheetButton label="Theek hai" kind="ghost" onPress={onClose} />
      </PaySheetShell>
    );
  }

  const link = upiLink(info, pk);
  const qr = Math.min(240, W - 120);

  const send = async () => {
    if (sending) return;
    setErr('');
    // Log me aksar log UPI ID likh dete hain, UTR nahi
    if (utr.indexOf('@') >= 0) {
      setErr(
        'Ye UPI ID lag rahi hai. UTR ek number hota hai (jaise 412345678901) jo payment ke baad aapki payment app me "UPI Ref No" ya "Transaction ID" ke naam se dikhta hai.',
      );
      return;
    }
    setSending(true);
    try {
      const token = await getToken();
      const r = await submitPayment({ pack: pk, utrRaw: utr, user, profile, buyFrom, token });
      if (r.ok) {
        setSentUtr(cleanUtr(utr));
        setSentPack(pk);
        setUtr('');
      } else {
        setErr(r.message);
      }
    } catch (e) {
      setErr('Request nahi gayi. Internet check karo.');
    }
    setSending(false);
  };

  return (
    <PaySheetShell visible title={title} onClose={onClose}>
      <View style={[styles.qrBox, { width: qr + 24, height: qr + 24 }]}>
        <QrCode text={link} size={qr} />
      </View>
      <SheetButton
        label="UPI app se pay karo"
        onPress={() => {
          setErr('');
          Linking.openURL(link).catch(() => setErr('UPI app nahi mili. QR scan karo.'));
        }}
      />
      <Text style={[styles.hint, { color: c.muted }]}>
        {'Dusre phone se QR scan karo, ya upar wale button se apni UPI app kholo. UPI ID: ' +
          upi +
          '\nPaise bhejne ke baad apna UTR / Transaction ID neeche likho. Aapke paise check hone ke baad coins mil jayenge.'}
      </Text>
      <Text style={[styles.label, { color: c.muted }]}>UTR / Transaction ID</Text>
      <TextInput
        value={utr}
        onChangeText={(t) => {
          setUtr(t);
          if (err) setErr('');
        }}
        onFocus={() => setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 250)}
        placeholder="jaise 412345678901"
        placeholderTextColor={c.muted}
        autoCapitalize="characters"
        autoCorrect={false}
        style={[styles.input, { backgroundColor: c.surface, borderColor: err ? RED : c.line, color: c.text }]}
      />
      {err ? <Text style={[styles.err, { color: RED }]}>{err}</Text> : null}
      <SheetButton
        label={sending ? 'Bhej raha hoon...' : 'Bhej diya'}
        loading={sending}
        disabled={sending}
        onPress={send}
      />
      <SheetButton label="Band karo" kind="ghost" disabled={sending} onPress={onClose} />
    </PaySheetShell>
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
  qrBox: {
    alignSelf: 'center',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 12,
    marginBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { fontSize: 13.5, lineHeight: 20, marginTop: 14 },
  label: { fontSize: 13, marginTop: 14, marginBottom: 6 },
  input: {
    height: 50,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 17,
    marginBottom: 4,
  },
  err: { fontSize: 14.5, lineHeight: 21, marginTop: 8, marginBottom: 2 },
  okRow: { alignItems: 'center', marginBottom: 8, marginTop: 10 },
});
