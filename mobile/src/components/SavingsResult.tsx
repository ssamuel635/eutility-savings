// The savings result, as its own sheet that slides up over the calculator:
// the headline figure on a local photo, the plans to pick from, and the next
// step pinned at the bottom. "Edit details" slides it away again.

import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { PricedPlan, SavingsQuote } from '@/api';
import { money } from '@/lib/format';
import { livePromo } from '@/lib/promo';
import { colors, fonts, radius, space, TOUCH } from '@/theme';
import { CONFIG } from '@/engine';
import { Button } from './Button';
import { Confetti } from './Confetti';
import { CountUp, FadeIn, PopIn } from './Motion';
import { FadedPhoto } from './Photo';
import { SpeechBubble } from './SpeechBubble';
import { Pill } from './Surfaces';
import { Text } from './Text';

interface Props {
  quote: SavingsQuote | null;
  visible: boolean;
  chosenId: string | null;
  onChoose: (id: string) => void;
  onClose: () => void;
  onSwitch: (chosen: PricedPlan) => void;
  onWhatsApp: (chosen: PricedPlan) => void;
  onEmail: (chosen: PricedPlan) => void;
}

export function SavingsResult({ quote, visible, chosenId, onChoose, onClose, onSwitch, onWhatsApp, onEmail }: Props) {
  if (!quote) return null;
  const options: PricedPlan[] = [quote.recommended, ...quote.alternatives].filter((x): x is PricedPlan => !!x);
  const chosen = options.find((o) => o.plan.id === chosenId) ?? null;
  const rec = quote.recommended;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={s.wrap} edges={['top', 'bottom']}>
        <View style={s.head}>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit details" onPress={onClose} hitSlop={8} style={s.back}>
            <Ionicons name="chevron-back" size={22} color={colors.blue} />
            <Text variant="bodyStrong" color={colors.blue}>Edit details</Text>
          </Pressable>
          <Text variant="caption">{quote.input.kwh.toLocaleString('en-SG')} kWh a month</Text>
        </View>

        <ScrollView contentContainerStyle={s.body}>
          <FadedPhoto name={rec ? 'parkBench' : 'estate'} ratio={16 / 9} style={s.photo} fade="tall" />
          <View style={s.headline} accessibilityLiveRegion="polite">
            {rec ? (
              <>
                <PopIn delay={150}>
                  <SpeechBubble>
                    <Text variant="h2" color={colors.white}>You could save</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                      <CountUp key={quote.id} variant="figure" color={colors.white} value={rec.savingYearly} format={(n) => money(n)} style={{ fontSize: 46, lineHeight: 52 }} />
                      <Text variant="h2" color={colors.white}> a year</Text>
                    </View>
                  </SpeechBubble>
                </PopIn>
                <Text variant="small">About {money(rec.savingMonthly)} a month against your {money(quote.current.monthly)} bill today.</Text>
              </>
            ) : (
              <>
                <Text variant="h1">Good news — you’re already on one of the cheapest plans.</Text>
                <Text variant="small">Try a different contract length, or check again when the tariff changes.</Text>
              </>
            )}
          </View>

          {options.length ? (
            <FadeIn delay={250} style={{ gap: space.md }}>
              <Text variant="h3">Pick a plan</Text>
              {options.map((o, i) => (
                <PlanOption key={o.plan.id} option={o} best={i === 0 && !!rec} selected={o.plan.id === chosenId} onPress={() => onChoose(o.plan.id)} />
              ))}
            </FadeIn>
          ) : null}

          <Text variant="caption" center>
            Estimates use retailer rates checked on {quote.ratesAsAt}. Promotions aren’t included in the savings figure.
          </Text>
        </ScrollView>

        {chosen ? (
          <View style={s.footer}>
            <Button label="Switch to this plan" icon="arrow-forward" iconAfter onPress={() => onSwitch(chosen)} />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button label="WhatsApp" variant="whatsapp" icon="logo-whatsapp" small style={{ flex: 1 }} onPress={() => onWhatsApp(chosen)} />
              <Button label="Email us" variant="secondary" icon="mail-outline" small style={{ flex: 1 }} onPress={() => onEmail(chosen)} />
            </View>
          </View>
        ) : (
          <View style={s.footer}><Button label="Edit details" variant="secondary" onPress={onClose} /></View>
        )}
        {/* Celebrate a real saving, as the website does: only above the same threshold, once per result */}
        <Confetti key={quote.id} run={visible && !!rec && rec.savingYearly >= CONFIG.confettiThreshold} />
      </SafeAreaView>
    </Modal>
  );
}

function PlanOption({ option, best, selected, onPress }: { option: PricedPlan; best: boolean; selected: boolean; onPress: () => void }) {
  const { plan } = option;
  const promo = livePromo(plan.promo);
  // The fine print is a button of its own, so it sits beside the choice, not inside it.
  return (
    <View style={[s.option, selected && s.optionOn]}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={`${plan.retailer} ${plan.name}, about ${money(option.monthly)} a month, saves ${money(option.savingYearly)} a year`}
        onPress={onPress}
        style={s.choice}
      >
        <View style={s.optionHead}>
          <View style={{ flex: 1 }}>
            <Text variant="caption">{plan.retailer}</Text>
            <Text variant="h3">{plan.name}</Text>
          </View>
          <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={24} color={selected ? colors.blue : colors.inkMuted} />
        </View>
        <View style={s.optionNums}>
          <View><Text variant="caption">Est. monthly</Text><Text variant="bodyStrong">{money(option.monthly, 2)}</Text></View>
          <View><Text variant="caption">You save</Text><Text variant="bodyStrong" color={option.savingYearly > 0 ? colors.orangeAA : colors.inkSoft}>{money(option.savingYearly)}/yr</Text></View>
        </View>
        <Text variant="caption">{plan.priceLabel} · {plan.contractLabel}</Text>
        <View style={s.tags}>
          {best ? <Pill label="Best saving" tone="orange" icon="star" /> : null}
          {plan.tags.filter((t) => t !== 'Promotion' || promo).slice(0, 3).map((t) => <Pill key={t} label={t} tone={t === 'Green' ? 'green' : t === 'Promotion' ? 'red' : 'navy'} />)}
        </View>
        {promo && selected ? <Text variant="caption" color={colors.orangeAA}>Promotion: {promo.title}{promo.value ? ` — ${promo.value}` : ''}</Text> : null}
      </Pressable>
      {selected && (plan.contractMonths || plan.deposit) ? <FinePrint plan={plan} /> : null}
    </View>
  );
}

/** Early termination and deposit, folded away until asked for, as on the website. */
function FinePrint({ plan }: { plan: PricedPlan['plan'] }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={s.fees}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={({ pressed }) => [s.feesHead, pressed && { opacity: 0.6 }]}>
        <Text variant="small" color={colors.ink} style={{ flex: 1, fontFamily: fonts.semibold }}>Plan details and fine print</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.blue} />
      </Pressable>
      {open ? (
        <View style={s.feesBody}>
          {plan.contractMonths ? <Text variant="caption">Early termination: {plan.earlyTermination || 'see retailer terms'}</Text> : null}
          {plan.deposit ? <Text variant="caption">Deposit: {plan.deposit}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.white },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44 },
  body: { padding: space.xl, gap: space.xl, paddingBottom: space.x4 },
  photo: { marginTop: -space.xl, marginHorizontal: -space.xl },
  // Below the photo on clean white, like the screen headers (PhotoHeader).
  headline: { gap: space.sm, marginTop: -12 },
  option: { backgroundColor: colors.white, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border },
  choice: { padding: space.lg, gap: space.sm },
  optionOn: { borderColor: colors.blue, backgroundColor: '#FFF6F1' },
  optionHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  optionNums: { flexDirection: 'row', gap: space.x3 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fees: { marginHorizontal: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  feesHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: TOUCH },
  feesBody: { gap: space.sm, paddingBottom: space.lg },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.md, gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: colors.white },
});
