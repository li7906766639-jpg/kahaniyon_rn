import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Coin } from '../components/Chrome';
import {
  fmtC,
  groupByMonth,
  loadPays,
  mergePays,
  PAY_STATUS,
  PayRec,
  phSrc,
  phSources,
  phSummary,
  phWhen2,
  savePays,
} from '../data/coins';
import { useAuth } from '../fb/AuthContext';
import { queryPaymentsByUid } from '../fb/rest';
import { useColors } from '../theme';

/// Purchase History: summary, filter (kahan se kharida) aur mahine ke hisaab se list.
export function PurchaseHistoryScreen({ onBack }: { onBack: () => void }) {
  const c = useColors();
  const auth = useAuth();
  const uid = auth.user ? auth.user.uid : '';
  const [rows, setRows] = useState<PayRec[]>([]);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!uid) {
        setNote('Purchase history dekhne ke liye login karo.');
        setLoading(false);
        return;
      }
      const local = await loadPays(uid);
      if (!alive) return;
      setRows(local);
      try {
        const tok = await auth.getToken();
        if (!tok) throw new Error('no token');
        const remote = await queryPaymentsByUid(uid, tok);
        const merged = mergePays(local, remote);
        if (!alive) return;
        setRows(merged);
        setNote('');
        savePays(uid, merged);
      } catch (e) {
        if (alive) setNote('Poori history abhi load nahi ho payi. Jo phone me saved hai wahi dikh raha hai.');
      }
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const srcs = phSources(rows);
  const active = filter === 'All' || srcs.indexOf(filter) >= 0 ? filter : 'All';
  const shown = active === 'All' ? rows : rows.filter((r) => phSrc(r) === active);
  const sum = phSummary(shown);
  const groups = groupByMonth(shown);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={styles.head}>
        <Pressable accessibilityLabel="Wapas" onPress={onBack} style={styles.back}>
          <Ionicons name="arrow-back" size={26} color={c.text} />
        </Pressable>
        <Text style={[styles.title, { color: c.text }]}>Purchase History</Text>
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.body}
        showsHorizontalScrollIndicator={false}
        alwaysBounceHorizontal={false}
      >
        {note ? <Text style={[styles.note, { color: c.muted }]}>{note}</Text> : null}

        <View style={styles.sum}>
          {[
            ['Coins mile', fmtC(sum.coins)],
            ['Kharch', '\u20B9' + fmtC(sum.rs)],
            ['Payments', String(sum.count)],
          ].map(([l, v]) => (
            <View key={l} style={[styles.sbox, { backgroundColor: c.surface, borderColor: c.line }]}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.sv, { color: c.text }]}>
                {v}
              </Text>
              <Text numberOfLines={1} style={[styles.sl, { color: c.muted }]}>
                {l}
              </Text>
            </View>
          ))}
        </View>

        {srcs.length ? (
          <View style={styles.filters}>
            {['All', ...srcs].map((f) => {
              const on = f === active;
              return (
                <Pressable
                  key={f}
                  accessibilityLabel={f}
                  onPress={() => setFilter(f)}
                  style={[styles.fchip, { backgroundColor: on ? '#f5b83d' : c.surface2 }]}
                >
                  <Text numberOfLines={1} style={{ color: on ? '#1a1305' : c.text, fontWeight: '600', fontSize: 14 }}>
                    {f}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {!loading && !groups.length ? (
          <Text style={[styles.empty, { color: c.muted }]}>Abhi koi kharidari nahi hui.</Text>
        ) : null}

        {groups.map((g) => (
          <View key={g.key}>
            <View style={styles.mon}>
              <Text style={[styles.monT, { color: c.text }]}>{g.label}</Text>
              <Text style={[styles.monS, { color: c.muted }]}>{'\u20B9' + fmtC(g.paidSum) + ' paid'}</Text>
            </View>
            {g.rows.map((r) => {
              const st = PAY_STATUS[r.status] || PAY_STATUS.pending;
              const src = phSrc(r);
              return (
                <View key={r.utr} style={[styles.row, { backgroundColor: c.surface, borderColor: c.line }]}>
                  <Coin size={40} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={[styles.rd, { color: c.muted }]}>
                      {phWhen2(r.createdAt)}
                    </Text>
                    <Text numberOfLines={1} style={[styles.rc, { color: c.text }]}>
                      {fmtC(r.coins) + ' Coins'}
                    </Text>
                    {src ? (
                      <Text numberOfLines={1} style={[styles.rd, { color: c.muted }]}>
                        {src}
                      </Text>
                    ) : null}
                    <Text numberOfLines={1} style={[styles.rd, { color: c.muted }]}>
                      {'UTR: ' + r.utr}
                    </Text>
                  </View>
                  <View style={styles.right}>
                    <Text style={[styles.rp, { color: c.text }]}>{'\u20B9' + r.price}</Text>
                    <Text numberOfLines={2} style={[styles.rs, { color: st[1] }]}>
                      {st[0]}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 58 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 21, fontWeight: '700' },
  body: { paddingHorizontal: 20, paddingBottom: 40 },
  note: { fontSize: 14, lineHeight: 20, marginBottom: 12 },
  sum: { flexDirection: 'row', gap: 10 },
  sbox: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center' },
  sv: { fontSize: 20, fontWeight: '800' },
  sl: { fontSize: 12.5, marginTop: 4 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  fchip: { maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99 },
  empty: { fontSize: 15, marginTop: 24, textAlign: 'center' },
  mon: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 10 },
  monT: { fontSize: 18, fontWeight: '700' },
  monS: { fontSize: 13.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 16, padding: 12, marginBottom: 10 },
  rd: { fontSize: 12.5 },
  rc: { fontSize: 17, fontWeight: '700', marginVertical: 1 },
  right: { alignItems: 'flex-end', maxWidth: '34%' },
  rp: { fontSize: 17, fontWeight: '800' },
  rs: { fontSize: 12.5, fontWeight: '600', textAlign: 'right', marginTop: 2 },
});
