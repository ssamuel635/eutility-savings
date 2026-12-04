// Account, laid out like an Instagram profile rather than a settings list:
// who you are and what you've achieved at a glance (saving, draws waiting,
// friends switched), the two things people come here to do (edit, share their code),
// then the settings. Icons in one colour so the lists read calmly.

import { useEffect, useState } from 'react';
import { Alert, Linking, Platform, Share, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Button, Card, ListRow, Screen, Section, Text, Toggle } from '@/components';
import { api, type Plan } from '@/api';
import { useQuery } from '@/hooks/useQuery';
import { displayPhone, money, monthLabel } from '@/lib/format';
import { shareMessage } from '@/lib/rewards';
import { PRIVACY_URL, SITE, TERMS_URL } from '@/lib/site';
import { generalMessage, openEmail, openWhatsApp } from '@/lib/whatsapp';
import { useCustomer, useSession } from '@/state/session';
import { colors, fonts, space } from '@/theme';

const NOT_ADDED = 'Not added yet';

/** Alert.alert has no buttons on web, so fall back to confirm() there. */
function confirmThen(title: string, message: string, action: string, run: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${message}`)) run();
    return;
  }
  Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: action, style: 'destructive', onPress: run }]);
}

export default function Profile() {
  const customer = useCustomer();
  const { signOut, update } = useSession();
  const [plan, setPlan] = useState<Plan | null>(null);
  const { data } = useQuery(async () => {
    const [apps, quote, referrals] = await Promise.all([api.applications.list(), api.savings.latest(), api.referrals.summary()]);
    return { saving: apps[0]?.estimatedSavingYearly || quote?.recommended?.savingYearly || 0, referrals };
  });

  useEffect(() => {
    (async () => {
      const id = customer.currentPlanId;
      const sheet = (await api.plans.catalogue()).plans.find((p) => p.id === id);
      // FXMedia's plans aren't in the price sheet: take it from the switch that put them on it
      setPlan(sheet ?? (id ? (await api.applications.list()).find((a) => a.plan?.id === id)?.plan ?? null : null));
    })().catch(() => {});
  }, [customer.currentPlanId]);

  const initials = customer.fullName.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const setPref = (k: keyof typeof customer.preferences) => (v: boolean) => update({ preferences: { ...customer.preferences, [k]: v } }).catch(() => {});
  const switched = data?.referrals.successful ?? 0;
  const share = () => data && Share.share({ message: shareMessage(data.referrals.code, data.referrals.link) });

  return (
    <Screen tabs>
      {/* Who you are, and what you've got out of SoEasy so far */}
      <View style={s.head}>
        <View style={s.avatar}><Text style={s.initials}>{initials}</Text></View>
        <View style={s.stats}>
          <Stat value={data ? (data.saving > 0 ? money(data.saving) : '—') : ' '} label="Saving / yr" accent />
          <Stat value={data ? String(data.referrals.draws.filter((d) => d.status === 'ready').length) : ' '} label="Draws waiting" />
          <Stat value={data ? String(switched) : ' '} label="Friends switched" />
        </View>
      </View>
      <View style={{ gap: 2, marginTop: -space.sm }}>
        <Text variant="h2">{customer.fullName}</Text>
        <Text variant="small">+65 {displayPhone(customer.phone)}</Text>
        <Text variant="caption">{customer.createdAt ? `Member since ${monthLabel(customer.createdAt.slice(0, 7))} · ` : ''}{customer.id}</Text>
      </View>
      <View style={s.actions}>
        <Button label="Edit details" variant="secondary" small style={{ flex: 1 }} onPress={() => router.push('/profile-edit')} />
        <Button label="Share code" variant="secondary" icon="share-social-outline" small style={{ flex: 1 }} onPress={share} />
      </View>

      <Section title="Your details">
        <Card rows>
          <ListRow icon="mail-outline" tone="blue" label="Email" value={customer.email || NOT_ADDED} />
          <ListRow icon="home-outline" tone="blue" label="Address" value={[customer.address.replace(/-/g, '\u2011'), customer.postal && `Singapore ${customer.postal}`].filter(Boolean).join(', ') || NOT_ADDED} />
          <ListRow icon="business-outline" tone="blue" label="Home type" value={customer.dwelling ?? NOT_ADDED} last />
        </Card>
      </Section>

      <Section title="Electricity">
        <Card rows>
          <ListRow icon="flash-outline" tone="blue" label="Current plan" value={plan ? `${plan.retailer} · ${plan.name}` : 'Not set yet'} onPress={() => router.navigate('/savings')} />
          <ListRow icon="speedometer-outline" tone="blue" label="Monthly usage" value={customer.monthlyKwh ? `${customer.monthlyKwh.toLocaleString('en-SG')} kWh` : 'Not set yet'} onPress={() => router.navigate('/savings')} last />
        </Card>
      </Section>

      <Section title="Notifications">
        <Card>
          <Toggle label="App notifications" hint="When your switch moves to the next step." value={customer.preferences.pushNotifications} onChange={setPref('pushNotifications')} />
          <Toggle label="WhatsApp updates" hint="The same updates, on WhatsApp." value={customer.preferences.whatsappUpdates} onChange={setPref('whatsappUpdates')} />
        </Card>
      </Section>

      <Section title="Help">
        <Card rows>
          <ListRow icon="logo-whatsapp" tone="blue" label="Chat on WhatsApp" onPress={() => openWhatsApp(generalMessage())} />
          <ListRow icon="mail-outline" tone="blue" label="Email us" onPress={() => openEmail(generalMessage(), 'Question from the SoEasy app')} />
          <ListRow icon="help-circle-outline" tone="blue" label="FAQ" onPress={() => Linking.openURL(`${SITE}/faq.html`)} />
          <ListRow icon="document-text-outline" tone="blue" label="Terms and conditions" onPress={() => Linking.openURL(TERMS_URL)} />
          <ListRow icon="shield-checkmark-outline" tone="blue" label="Privacy statement" onPress={() => Linking.openURL(PRIVACY_URL)} last />
        </Card>
      </Section>

      <Button label="Sign out" variant="ghost" icon="log-out-outline" onPress={() => confirmThen('Sign out?', 'You can sign back in with your phone number.', 'Sign out', signOut)} />

      <Text variant="caption" center>SoEasy app v{Constants.expoConfig?.version ?? '1.0.0'}. SoEasy is powered by Eutility.</Text>
    </Screen>
  );
}

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <View style={s.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={[s.statValue, accent && { color: colors.orangeDisplay }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text variant="caption" center numberOfLines={2}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingTop: space.md },
  avatar: { width: 84, height: 84, borderRadius: 42, borderWidth: 2, borderColor: colors.blue, backgroundColor: colors.blueTint, alignItems: 'center', justifyContent: 'center' },
  initials: { fontFamily: fonts.head, fontSize: 28, lineHeight: 34, color: colors.navy },
  stats: { flex: 1, flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 2 },
  statValue: { fontFamily: fonts.head, fontSize: 19, lineHeight: 24, color: colors.heading },
  actions: { flexDirection: 'row', gap: space.sm },
});
