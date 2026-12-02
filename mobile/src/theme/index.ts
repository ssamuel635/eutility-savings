// Design tokens — SoEasy (brand book: Eysy Digital, 24 Nov 2026), the same palette and type as the website
// (../assets/css/styles.css), so the app and site read as one brand.

export const colors = {
  blue: '#160F33',  // Ink — buttons, links, selected states (the token keeps its old name, as on the website)
  deep: '#2B2350',  // pressed / selected: a lighter Ink
  heading: '#160F33',  // headings and big numbers: Ink
  ink: '#160F33',  // strong labels and values
  inkSoft: '#3D3854',  // body copy
  inkMuted: '#625C77',  // captions, helper text
  orange: '#FF5F1F',  // Hot orange — accents, icons, large shapes (white on it is only 3:1, so no small text)
  orangeAA: '#C2410C',  // orange for small text on white (5.2:1)
  orangeDisplay: '#FF5F1F',  // Hot orange for large savings figures
  green: '#2E7D32',
  red: '#D32F2F',
  amber: '#FFB300',
  border: '#E8E0DC',  // the one hairline colour
  cloud: '#FFF6F1',  // Warm white: alternate surfaces, empty tracks
  canvas: '#FFFFFF',      // app background: white
  navy: '#160F33',  // banners and big surfaces: Ink
  hero: '#160F33',  // the Home hero: Ink
  blueSoft: '#FFEDE4',  // tinted buttons and selected rows
  white: '#FFFFFF',
  blueTint: '#FFEDE4',
  orangeTint: '#FFF1EA',
  greenTint: '#E8F5E9',
  redTint: '#FDECEA',
  // Status only (20 Oct 2026): a light green that means "done" or "on track" —
  // switch progress, active plans, accepted bills. Never used for decoration, so
  // it always means the same thing and is hard to miss.
  success: '#1E7B44',     // text and ticks (5.6:1 on white)
  successTint: '#EDF7F0', // light fill behind status tags and ticks
  successLine: '#A3D9B8', // their border
  // WhatsApp buttons only (27 Oct 2026, matching the website's .btn--wa): green
  // with Ink text, since white on this green fails contrast.
  whatsapp: '#25D366',
  whatsappPressed: '#1FB859',
} as const;

/** Icon tiles (actions, menus): white, with the glyph and a fine border in
 *  one of the logo's two colours — Ink and orange. Nothing
 *  outside the brand palette, no fills, no glow: calm and commercial.
 *  (green/red/teal stay as names so older screens keep working, but they
 *  resolve to brand colours.) */
const BRAND_TILE = {
  blue: { fg: '#160F33', bg: '#FFFFFF', border: 'rgba(22, 15, 51, 0.3)' },
  navy: { fg: '#160F33', bg: '#FFFFFF', border: 'rgba(22, 15, 51, 0.3)' },
  orange: { fg: '#C2410C', bg: '#FFFFFF', border: 'rgba(255, 95, 31, 0.5)' },
} as const;
export const tiles = {
  ...BRAND_TILE,
  green: BRAND_TILE.blue,
  red: BRAND_TILE.orange,
  teal: BRAND_TILE.navy,
} as const;
export type TileTone = keyof typeof tiles;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, x3: 32, x4: 40 } as const;

// Same rules as the website (styles.css, v16): cards have 24px corners,
// inputs 12, buttons and chips are pills; circles only for avatars and dots.
// `item` is for things you browse and tap one of (reward cards, home-type
// stories, the promo): rounded and lifted, so a row of them scrolls like cards.
export const radius = { xs: 8, sm: 12, md: 12, card: 24, item: 24, round: 999 } as const;

// Parkinsans for headings, buttons and big numbers; Inter for everything else.
export const fonts = {
  head: 'Parkinsans_700Bold',
  headSemi: 'Parkinsans_600SemiBold',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

// No shadows (Version 2): depth comes from borders and colour. Kept as empty
// styles so existing `...shadow.card` spreads stay valid.
export const shadow = { card: {}, lift: {} } as const;

/** Soft lift for browsable items and icon tiles only (never page sections). */
export const elevate = {
  item: { boxShadow: '0 6px 18px rgba(22, 15, 51, 0.12)' },
  /** A tile's shadow in its own colour, so it glows rather than greys. */
  tile: (hex: string) => ({ boxShadow: `0 4px 12px ${hex}55` }),
} as const;

/** Minimum touch target (Apple HIG / Material). */
export const TOUCH = 48;
