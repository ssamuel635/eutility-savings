// Savings by home type, as on the website's Testimonials page: a photo per type of home and a real
// estimate from the price sheet (no made-up testimonials).

import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { compare, CONFIG, RATES_DATE } from '@/engine';
import { money } from '@/lib/format';
import { colors, elevate, fonts, radius, space } from '@/theme';
import { FadedPhoto, type PhotoKey } from './Photo';
import { Text } from './Text';

const HOMES: { label: string; name: string; sentence: string; photo: PhotoKey }[] = [
  { label: 'HDB 3-room', name: '3-room HDB flat', sentence: 'A 3-room HDB flat', photo: 'motherChild' },
  { label: 'HDB 4-room', name: '4-room HDB flat', sentence: 'A 4-room HDB flat', photo: 'hdb' },
  { label: 'HDB 5-room', name: '5-room HDB flat', sentence: 'A 5-room HDB flat', photo: 'sofa' },
  { label: 'Condo', name: 'Condo', sentence: 'A condo', photo: 'estate' },
  { label: 'Landed', name: 'Landed home', sentence: 'A landed home', photo: 'livingRoom' },
];

export function HomeStories() {
  const stories = useMemo(() => HOMES.map((h) => {
    const kwh = CONFIG.homePresets.find((p) => p.label === h.label)?.kwh;
    if (!kwh) return null;
    const r = compare({ kwh, contract: '24' });
    return r.best && !r.alreadyBest ? { ...h, kwh, best: r.best } : null;
  }).filter((x): x is NonNullable<typeof x> => !!x), []);

  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: 4 }}>
        <Text variant="h2">Savings by home type</Text>
        <Text variant="small">What switching could look like, on today’s rates.</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.scroller} contentContainerStyle={s.row} decelerationRate="fast" snapToInterval={CARD + space.md} snapToAlignment="start" disableIntervalMomentum>
        {stories.map((st) => (
          <Pressable
            key={st.label}
            accessibilityRole="button"
            accessibilityLabel={`${st.name}: could save ${money(st.best.savingYearly)} a year. Check your own home.`}
            onPress={() => router.navigate({ pathname: '/savings', params: { kwh: String(st.kwh) } })}
            style={({ pressed }) => [s.card, pressed && s.pressed]}
          >
            <View style={s.clip}>
            <FadedPhoto name={st.photo} ratio={3 / 2}>
              <Text style={s.home}>{st.name}</Text>
            </FadedPhoto>
            <View style={s.body}>
              <Text style={s.save}>{money(st.best.savingYearly)}<Text style={s.saveUnit}> a year</Text></Text>
              <Text variant="small">{st.sentence} using about {st.kwh.toLocaleString('en-SG')} kWh a month, moving from SP Group’s tariff to {st.best.plan.retailer} {st.best.plan.name}.</Text>
              <Text variant="caption">Example estimate, rates as at {RATES_DATE}.</Text>
              <Text variant="bodyStrong" color={colors.blue} style={{ fontSize: 14 }}>Check your own home →</Text>
            </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const CARD = 264;
const s = StyleSheet.create({
  // Bleed to the screen edges so cards scroll past the padding.
  // Vertical padding leaves room for the cards' shadows inside the scroller.
  scroller: { marginHorizontal: -space.xl },
  row: { gap: space.md, paddingHorizontal: space.xl, paddingTop: 4, paddingBottom: 18 },
  card: { width: CARD, borderRadius: radius.item, backgroundColor: colors.white, ...elevate.item },
  clip: { borderRadius: radius.item, overflow: 'hidden' },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.92 },
  home: { position: 'absolute', left: space.lg, bottom: 10, fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  body: { padding: space.lg, paddingTop: space.xs, gap: 6 },
  save: { fontFamily: fonts.head, fontSize: 28, lineHeight: 32, color: colors.orangeDisplay, letterSpacing: -0.5 },
  saveUnit: { fontFamily: fonts.bold, fontSize: 14, color: colors.orangeAA, letterSpacing: 0 },
});
