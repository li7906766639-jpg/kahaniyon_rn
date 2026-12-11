import React, { useState } from 'react';
import { Linking, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import type { AppInfo } from '../data/appInfo';
import { fmtC, Pack, upiLink } from '../data/coins';
import { submitPayment } from '../data/payments';
import type { Profile } from '../data/profile';
import { useColors } from '../theme';
import { QrCode } from './QrCode';
import { Sheet, SheetButton } from './Sheet';

type Props = {
  pack: Pack | null;
  info: AppInfo;
  user: { uid: string; email: string } | null;
  profile: Profile;
  buyFrom: { id: string; title: string } | null;
  getToken: () => Promise<string | null>;
  onClose: () => void;
  toast: (m: string) => void;
};

/// UPI se payment: QR, UPI app ka button, UTR likhne ki jagah.
export function PaySheet({ pack, info, user, profile, buyFrom, getToken, onClose, toast }: Props) {
  const c = useColors();
  const { width: W } = useWindowDimensions();
  const [utr, setUtr] = useState('');
  const [sending, setSending] = useState(false);
  const upi = String(info.upiId || '').trim();

  if (!pack) return <Sheet visible={false} onClose={onClose} title="" />;
  const title = fmtC(pack.coins) + ' Coins \u2014 \u20B9' + pack.price;

  if (!upi) {
    return (
      <Sheet
        visible
        onClose={onClose}
        title={title}
        text="Payment abhi chalu nahi hai. Thodi der baad dobara aana."
      >
        <SheetButton label="Theek hai" kind="ghost" onPress={onClose} />
      </Sheet>
    );
  }

  const link = upiLink(info, pack);
  const qr = Math.min(240, W - 120);

  const send = async () => {
    if (sending) return;
    setSending(true);
    const token = await getToken();
    const r = await submitPayment({ pack, utrRaw: utr, user, profile, buyFrom, token });
    setSending(false);
    toast(r.message);
    if (r.ok) {
      setUtr('');
      onClose();
    }
  };

  return (
    <Sheet visible onClose={onClose} title={title}>
      <View style={[styles.qr, { width: qr + 24, height: qr + 24 }]}>
        <QrCode text={link} size={qr} />
      </View>
      <SheetButton
        label="UPI app se pay karo"
        onPress={() => {
          Linking.openURL(link).catch(() => toast('UPI app nahi mili. QR scan karo.'));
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
        onChangeText={setUtr}
        placeholder="jaise 412345678901"
        placeholderTextColor={c.muted}
        autoCapitalize="characters"
        autoCorrect={false}
        style={[styles.input, { backgroundColor: c.surface, borderColor: c.line, color: c.text }]}
      />
      <SheetButton label={sending ? 'Bhej raha hoon...' : 'Bhej diya'} onPress={send} disabled={sending} />
      <SheetButton label="Band karo" kind="ghost" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  qr: {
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
});
