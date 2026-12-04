// The brand's speech bubble (brand book p.11-12, as on the website): SoEasy
// speaks in orange, with a square bottom-left corner and a tail. White on hot
// orange is only 3:1, so put large bold words in it, nothing small.

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, space } from '@/theme';

export function SpeechBubble({ children }: { children: ReactNode }) {
  return (
    <View style={s.wrap}>
      <View style={s.body}>{children}</View>
      <View style={s.tail} />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignSelf: 'flex-start', maxWidth: '100%' },
  body: { backgroundColor: colors.orange, borderRadius: 30, borderBottomLeftRadius: 0, paddingHorizontal: space.xxl, paddingVertical: space.lg },
  // A triangle from borders; it overlaps the body by a point so no seam shows.
  tail: { width: 0, height: 0, marginTop: -1, borderTopWidth: 18, borderTopColor: colors.orange, borderRightWidth: 24, borderRightColor: 'transparent' },
});
