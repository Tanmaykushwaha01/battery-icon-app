import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { BatteryTelemetry, EmojiBatteryConfig } from '../types/battery';
import { DEFAULT_BATTERY_CONFIG } from '../features/battery/expressionMapper';
import { encryptedStateStorage } from './mmkvStorage';

export interface BatteryStoreState {
  telemetry: BatteryTelemetry;
  config: EmojiBatteryConfig;
  setTelemetry: (telemetry: BatteryTelemetry) => void;
  updateConfig: (patch: Partial<EmojiBatteryConfig>) => void;
  resetConfig: () => void;
}

export const useBatteryStore = create<BatteryStoreState>()(
  persist(
    (set) => ({
      telemetry: {
        level: 84,
        chargingState: 'UNPLUGGED',
        isCharging: false,
        temperatureCelsius: 30.8,
        isLowPowerMode: false,
        voltageMv: 4180,
        timestamp: Date.now(),
      },
      config: DEFAULT_BATTERY_CONFIG,

      setTelemetry: (telemetry) => set({ telemetry }),

      updateConfig: (patch) =>
        set((state) => ({
          config: { ...state.config, ...patch },
        })),

      resetConfig: () => set({ config: DEFAULT_BATTERY_CONFIG }),
    }),
    {
      name: 'heropals-battery-v1',
      storage: createJSONStorage(() => encryptedStateStorage),
      partialize: (state) => ({ config: state.config }),
    },
  ),
);
