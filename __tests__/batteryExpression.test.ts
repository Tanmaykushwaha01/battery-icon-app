import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_BATTERY_CONFIG,
  mapBatteryExpression,
  resolveBatteryTier,
} from '../src/features/battery/expressionMapper';
import { EMOJI_STYLE_LIST } from '../src/features/battery/emojiSets';

test('battery expression tiers map every percentage band accurately', () => {
  assert.equal(resolveBatteryTier(100, false), 'ENERGETIC');
  assert.equal(resolveBatteryTier(81, false), 'ENERGETIC');
  assert.equal(resolveBatteryTier(80, false), 'HAPPY');
  assert.equal(resolveBatteryTier(51, false), 'HAPPY');
  assert.equal(resolveBatteryTier(50, false), 'TIRED');
  assert.equal(resolveBatteryTier(21, false), 'TIRED');
  assert.equal(resolveBatteryTier(20, false), 'CRITICAL');
  assert.equal(resolveBatteryTier(1, false), 'CRITICAL');
  assert.equal(resolveBatteryTier(0, false), 'EMPTY');
  assert.equal(resolveBatteryTier(12, true), 'CHARGING');
});

test('critical battery triggers shake alert and overheat warning overrides secondary glyph', () => {
  const crit = mapBatteryExpression(
    {
      level: 8,
      isCharging: false,
      chargingState: 'UNPLUGGED',
      temperatureCelsius: 32,
      isLowPowerMode: true,
    },
    DEFAULT_BATTERY_CONFIG,
  );
  assert.equal(crit.shouldShake, true);
  assert.equal(crit.tier, 'CRITICAL');

  const hot = mapBatteryExpression(
    {
      level: 90,
      isCharging: true,
      chargingState: 'WIRELESS',
      temperatureCelsius: 45,
      isLowPowerMode: false,
    },
    DEFAULT_BATTERY_CONFIG,
  );
  assert.equal(hot.secondaryGlyph, '🌡️');
  assert.equal(hot.moodLabel, 'Wireless Surge');
});

test('all five emoji battery styles provide glyphs for every tier', () => {
  assert.equal(EMOJI_STYLE_LIST.length, 5);
  for (const style of EMOJI_STYLE_LIST) {
    assert.ok(style.glyphs.ENERGETIC.length > 0);
    assert.ok(style.glyphs.HAPPY.length > 0);
    assert.ok(style.glyphs.TIRED.length > 0);
    assert.ok(style.glyphs.CRITICAL.length > 0);
    assert.ok(style.glyphs.EMPTY.length > 0);
    assert.ok(style.glyphs.CHARGING.length > 0);
  }
});
