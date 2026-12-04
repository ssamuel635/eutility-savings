// Lucky draw vouchers, the website's artwork (assets/js/widgets/voucher.js):
// the colour shows the prize level. Decoration only, so hidden from screen readers.

import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { CONFIG } from '@/engine';
import { colors, fonts } from '@/theme';
import { Text } from './Text';

const TIERS = {
  peach: { fill: ['#FFE6D9', '#FFC2A8'], text: colors.navy },
  orange: { fill: ['#FF7C47', '#F04A08'], text: colors.white },
  ink: { fill: ['#44357F', '#1F1647'], text: colors.white },
  gold: { fill: ['#FFE08A', '#F5B400', '#C97A00'], text: '#3B2500' },
} as const;

const tier = (value: number): keyof typeof TIERS => (value >= 500 ? 'gold' : value >= 50 ? 'ink' : value >= 10 ? 'orange' : 'peach');

function Voucher({ value, turn }: { value: number; turn: number }) {
  const t = TIERS[tier(value)];
  return (
    <LinearGradient colors={t.fill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.card, { transform: [{ rotate: `${turn}deg` }] }]}>
      <Text style={[s.value, { color: t.text }]} maxFontSizeMultiplier={1}><Text style={[s.unit, { color: t.text }]} maxFontSizeMultiplier={1}>S$</Text>{value}</Text>
    </LinearGradient>
  );
}

/** Three vouchers in a fan: the smallest prize, one in the middle and the top one. */
export function VoucherFan() {
  const all = CONFIG.rewards.prizes.map((p) => p.value).sort((a, b) => a - b);
  const values = [all[0], all[Math.floor((all.length - 1) / 2)], all[all.length - 1]];
  return (
    <View style={s.fan} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {values.map((v, i) => <Voucher key={v} value={v} turn={(i - 1) * 9} />)}
    </View>
  );
}

const s = StyleSheet.create({
  fan: { flexDirection: 'row', paddingLeft: 7 },
  card: { width: 45, height: 64, marginLeft: -7, borderRadius: 9, alignItems: 'center', paddingTop: 12 },
  value: { fontFamily: fonts.head, fontSize: 16, lineHeight: 21, letterSpacing: -0.6 },
  unit: { fontFamily: fonts.head, fontSize: 9, letterSpacing: 0 },
});
