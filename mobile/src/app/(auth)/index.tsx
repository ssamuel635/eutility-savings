// Welcome — first screen for anyone not signed in. Mirrors the website's
// homepage hero: a photo fading into white, the logo, and the price story.

import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Logo, Pill, Screen, Text } from '@/components';
import { FadedPhoto } from '@/components/Photo';
import { MARKET_PLANS, TARIFF, TARIFF_PERIOD } from '@/engine';
import { colors, fonts, radius, space } from '@/theme';

// The same three tags as the website hero.
const TAGS = ['Free', 'No obligation', 'Plans compared'];

// Same figure as the website hero: the lowest fixed rate on a contract
// of up to 24 months (no daily charge).
const LOWEST_FIXED = Math.min(...MARKET_PLANS.filter((p) => p.pricingType === 'fixed' && !p.dailyCharge && (p.contractMonths ?? 0) <= 24).map((p) => p.rate ?? Infinity));

export default function Welcome() {
  const insets = useSafeAreaInsets();
  return (
    <Screen
      edges={['bottom']}
      footer={
        <>
          <Button label="Continue with phone number" icon="phone-portrait-outline" onPress={() => router.push('/phone')} />
          <Button label="Sign in with email" variant="ghost" onPress={() => router.push('/email')} />
        </>
      }
    >
      <FadedPhoto name="sofa" ratio={4 / 3} focus="top" style={s.hero}>
        <View style={[s.logoPlate, { top: insets.top + space.md }]}><Logo height={38} /></View>
      </FadedPhoto>

      <View style={s.intro}>
        <Text variant="eyebrow" color={colors.orangeAA}>Independent energy experts since 1979</Text>
        <Text variant="display">Stop overpaying for electricity.</Text>
        <Text variant="body" color={colors.inkMuted}>We compare every retailer’s plans and handle the switch.</Text>
      </View>

      <View style={s.rates} accessibilityLabel={`Fixed plans up to 24 months, from ${LOWEST_FIXED.toFixed(2)} cents per kilowatt hour, against SP Group’s tariff of ${TARIFF.toFixed(2)}`}>
        <View style={{ flexShrink: 1 }}>
          <Text style={s.rate}>{LOWEST_FIXED.toFixed(2)}<Text style={s.unit}>¢/kWh</Text></Text>
          <Text variant="caption">Fixed plans up to{'\n'}24 months, from</Text>
        </View>
        <Text variant="bodyStrong" color={colors.inkMuted} style={{ paddingBottom: 20 }}>vs</Text>
        <View style={{ flexShrink: 1 }}>
          <Text style={[s.rate, s.tariff]}>{TARIFF.toFixed(2)}<Text style={s.unit}>¢/kWh</Text></Text>
          <Text variant="caption">SP Group tariff,{'\n'}{TARIFF_PERIOD}</Text>
        </View>
      </View>

      <View style={s.tags}>
        {TAGS.map((t) => <Pill key={t} label={t} icon="checkmark" />)}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  // Full-bleed: the photo runs edge to edge and under the status bar.
  hero: { marginTop: -space.xl, marginHorizontal: -space.xl },
  logoPlate: { position: 'absolute', left: space.xl, backgroundColor: colors.white, borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 10 },
  // White backing over the photo's last few points hides the seam some screens show there (as PhotoHeader does).
  intro: { gap: space.md, marginTop: -space.x3, marginHorizontal: -space.xl, paddingHorizontal: space.xl, paddingTop: 6, backgroundColor: colors.white },
  rates: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  rate: { fontFamily: fonts.head, fontSize: 30, lineHeight: 34, color: colors.blue, letterSpacing: -0.8 },
  tariff: { fontSize: 22, lineHeight: 28, color: colors.inkMuted },
  unit: { fontFamily: fonts.head, fontSize: 13, letterSpacing: 0 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
