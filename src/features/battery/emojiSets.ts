import type { BatteryExpressionTier, EmojiBatteryStyle } from '../../types/battery';

export interface EmojiStyleDefinition {
  id: EmojiBatteryStyle;
  label: string;
  description: string;
  glyphs: Record<BatteryExpressionTier, string>;
  secondary: Record<BatteryExpressionTier, string>;
}

export const EMOJI_STYLE_SETS: Record<EmojiBatteryStyle, EmojiStyleDefinition> = {
  CLASSIC_EMOJI: {
    id: 'CLASSIC_EMOJI',
    label: 'Classic Emoji',
    description: 'Expressive faces that react to every charge tier',
    glyphs: {
      ENERGETIC: '🤩',
      HAPPY: '😊',
      TIRED: '😅',
      CRITICAL: '😱',
      EMPTY: '😵',
      CHARGING: '⚡',
    },
    secondary: {
      ENERGETIC: '✨',
      HAPPY: '🔋',
      TIRED: '💧',
      CRITICAL: '🚨',
      EMPTY: '🪫',
      CHARGING: '🔋',
    },
  },
  HERO_MASK: {
    id: 'HERO_MASK',
    label: 'Hero Helmet',
    description: 'Armored & mystic hero power states',
    glyphs: {
      ENERGETIC: '🦸',
      HAPPY: '🛡️',
      TIRED: '⚔️',
      CRITICAL: '💥',
      EMPTY: '🫠',
      CHARGING: '🌩️',
    },
    secondary: {
      ENERGETIC: '🌟',
      HAPPY: '💙',
      TIRED: '⚠️',
      CRITICAL: '🔥',
      EMPTY: '🪫',
      CHARGING: '⚡',
    },
  },
  CHIBI_PET: {
    id: 'CHIBI_PET',
    label: 'Chibi Pet',
    description: 'Playful companion moods matching your battery',
    glyphs: {
      ENERGETIC: '🐶',
      HAPPY: '🐱',
      TIRED: '🐼',
      CRITICAL: '🙀',
      EMPTY: '💤',
      CHARGING: '🦊',
    },
    secondary: {
      ENERGETIC: '💖',
      HAPPY: '🐾',
      TIRED: '💦',
      CRITICAL: '❗',
      EMPTY: '💤',
      CHARGING: '⚡',
    },
  },
  NEON_CYBER: {
    id: 'NEON_CYBER',
    label: 'Neon Cyber',
    description: 'High-contrast synth telemetry symbols',
    glyphs: {
      ENERGETIC: '💎',
      HAPPY: '🔷',
      TIRED: '🔶',
      CRITICAL: '🔺',
      EMPTY: '⬛',
      CHARGING: '⚛️',
    },
    secondary: {
      ENERGETIC: '◈',
      HAPPY: '◉',
      TIRED: '◐',
      CRITICAL: '☢',
      EMPTY: '○',
      CHARGING: '⚡',
    },
  },
  MINIMAL: {
    id: 'MINIMAL',
    label: 'Minimal',
    description: 'Clean geometric indicator for compact notches',
    glyphs: {
      ENERGETIC: '●',
      HAPPY: '◕',
      TIRED: '◑',
      CRITICAL: '◔',
      EMPTY: '○',
      CHARGING: '⚡',
    },
    secondary: {
      ENERGETIC: '',
      HAPPY: '',
      TIRED: '!',
      CRITICAL: '!!',
      EMPTY: '×',
      CHARGING: '↑',
    },
  },
};

export const EMOJI_STYLE_LIST: EmojiStyleDefinition[] = Object.values(EMOJI_STYLE_SETS);
