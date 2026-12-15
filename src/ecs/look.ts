import visuals from './visuals.json' with { type: 'json' };
import {
  FRAMES,
  GREY,
  HAIR,
  LEGS,
  plain,
  SHOES,
  SKINS,
  SKIRTS,
  type Cheeks,
  type Cut,
  type Eyes,
  type Face,
  type Mouth,
} from './wardrobe';

export interface Choice {
  woman: boolean;
  skin: number;
  hair: number;
  cut: Cut;
  eyes: Eyes;
  mouth: Mouth;
  cheeks: Cheeks;
  face: Face;
  /** Frame colour, or null for none. */
  glasses: number | null;
  /** The parka in winter, a jacket in spring and autumn, a T-shirt in summer. */
  top: number;
  legs: number;
  /** Worn in spring and summer, or null for trousers all year. */
  skirt: number | null;
  /** Shoes, and snow boots in winter. */
  shoes: number;
}
type Key = keyof Choice;

/** Everything there is to pick from, in the order it's shown: up to 8 colours, a row of them. Anyone can wear anything. */
export const OPTIONS: { [K in Key]: readonly Choice[K][] } = {
  woman: [false, true],
  skin: SKINS,
  hair: [...HAIR, GREY],
  cut: ['short', 'quiff', 'curly', 'bald', 'long', 'ponytail', 'bun', 'bob'],
  eyes: ['dot', 'round', 'sparkle', 'happy', 'sleepy', 'lashes', 'angry', 'wink'],
  mouth: ['none', 'smile', 'grin', 'tongue', 'o', 'flat', 'smirk', 'frown'],
  face: ['bare', 'mustache', 'beard', 'goatee', 'earrings'],
  glasses: [null, ...FRAMES],
  top: [0xff6b4a, 0xf2b33d, 0x3fa37c, 0x2ec4b6, 0x5b8def, 0x7a6ff0, 0xe85d75, 0x2c3a47],
  legs: LEGS,
  skirt: [null, ...SKIRTS],
  shoes: SHOES,
  cheeks: ['plain', 'rosy', 'freckles'],
};

/** The plain look the player always had: what everything not picked yet falls back to. */
const BASE = plain(0);
export const DEFAULT: Choice = {
  woman: false,
  skin: BASE.skin,
  hair: BASE.hair,
  cut: BASE.cut,
  eyes: BASE.eyes,
  mouth: BASE.mouth,
  cheeks: BASE.cheeks,
  face: BASE.face,
  glasses: BASE.glasses,
  top: visuals['character.player'].shirts[0],
  legs: BASE.legs,
  skirt: BASE.skirt,
  shoes: BASE.shoes,
};
/** What the player is wearing. */

/** A saved look, with anything unknown (a colour from an older game, a typo) back to the default. Null if it isn't one. */
export function readLook(raw: unknown): Choice | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>,
    c = { ...DEFAULT } as Record<Key, unknown>;
  for (const k of Object.keys(OPTIONS) as Key[])
    if ((OPTIONS[k] as readonly unknown[]).includes(r[k])) c[k] = r[k];
  return c as unknown as Choice;
}
