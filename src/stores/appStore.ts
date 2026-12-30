// stores/appStore.ts — Global app state (service status, settings, navigation)

import { create } from 'zustand';
import { api, AppSettings, SystemInfo, defaultSettings } from '../lib/api';

interface AppStore {
  serviceOnline: boolean;
  settings: AppSettings;
  systemInfo: SystemInfo | null;
  isFirstRun: boolean;
  telemetryConsent: boolean;
  expertMode: boolean;

  checkService: () => Promise<void>;
  fetchSystemInfo: () => Promise<void>;
  loadSettings: () => Promise<void>;
  saveSettings: (settings: AppSettings) => Promise<void>;
  setExpertMode: (enabled: boolean) => void;
  setFirstRunComplete: () => void;
  acceptTelemetryConsent: () => void;
}

export const useAppStore = create<AppStore>((set, get) => ({
  serviceOnline: false,
  settings: defaultSettings(),
  systemInfo: null,
  isFirstRun: !localStorage.getItem('framelode_onboarded'),
  telemetryConsent: !!localStorage.getItem('framelode_consent'),
  expertMode: false,

  checkService: async () => {
    const online = await api.ping();
    set({ serviceOnline: online });
  },

  fetchSystemInfo: async () => {
    try {
      const info = await api.getSystemInfo();
      set({ systemInfo: info as SystemInfo });
    } catch {
      // Non-critical — service may not be running
    }
  },

  loadSettings: async () => {
    try {
      const settings = await api.getSettings();
      // O número de FPS é a base do HUD e não tem mais botão: quem o escondeu na beta precisa vê-lo de volta.
      settings.overlay.show_fps = true;
      set({ settings, expertMode: settings.expert_mode });
      // Quem já usava a beta não passa pela introdução de novo.
      if (await api.cameFromBeta()) get().setFirstRunComplete();
    } catch {
      // Use defaults
    }
  },

  saveSettings: async (settings) => {
    await api.saveSettings(settings);
    set({ settings, expertMode: settings.expert_mode });
  },

  setExpertMode: (enabled) => {
    const settings = { ...get().settings, expert_mode: enabled };
    set({ expertMode: enabled, settings });
    api.saveSettings(settings).catch(() => {});
  },

  setFirstRunComplete: () => {
    localStorage.setItem('framelode_onboarded', '1');
    set({ isFirstRun: false });
  },

  acceptTelemetryConsent: () => {
    localStorage.setItem('framelode_consent', '1');
    set({ telemetryConsent: true });
  },
}));
