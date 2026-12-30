// Estado global: serviço, ajustes e introdução. Quem aplica os ajustes é o Rust.

import { create } from 'zustand';
import { api, defaultSettings, isTauri } from '../lib/api';
import type { AppSettings, SystemInfo } from '../lib/api';

const SAVE_DELAY_MS = 250;
const SERVICE_START_TRIES = 20;
const SERVICE_START_WAIT_MS = 500;

interface AppStore {
  /** Falso até os ajustes do disco chegarem; antes disso, uma mudança gravaria o padrão por cima. */
  ready: boolean;
  serviceOnline: boolean;
  serviceStart: 'idle' | 'starting' | 'failed';
  settings: AppSettings;
  saveFailed: boolean;
  systemInfo: SystemInfo | null;
  isFirstRun: boolean;
  telemetryConsent: boolean;

  init: () => Promise<void>;
  startService: () => Promise<void>;
  fetchSystemInfo: () => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => void;
  retrySave: () => void;
  setFirstRunComplete: () => void;
  acceptTelemetryConsent: () => void;
}

let saveTimer: number | undefined;
let saves = Promise.resolve();
let started = false;

export const useAppStore = create<AppStore>((set, get) => {
  // Em fila: duas gravações ao mesmo tempo poderiam terminar na ordem errada.
  const save = () => {
    saves = saves.then(async () => {
      try {
        await api.saveSettings(get().settings);
        set({ saveFailed: false });
      } catch {
        set({ saveFailed: true });
      }
    });
  };

  return {
    ready: !isTauri,
    serviceOnline: false,
    serviceStart: 'idle',
    settings: defaultSettings(),
    saveFailed: false,
    systemInfo: null,
    isFirstRun: !localStorage.getItem('framelode_onboarded'),
    telemetryConsent: !!localStorage.getItem('framelode_consent'),

    init: async () => {
      if (!isTauri || started) return;
      started = true;
      const { listen } = await import('@tauri-apps/api/event');
      await listen<boolean>('service-online', e => set({ serviceOnline: e.payload }));
      await listen<boolean>('hud-enabled', e => set(st => ({
        settings: { ...st.settings, overlay: { ...st.settings.overlay, enabled: e.payload } },
      })));
      const [settings, serviceOnline, cameFromBeta] = await Promise.all([api.getSettings(), api.ping(), api.cameFromBeta()]);
      // Quem já usava a beta não passa pela introdução de novo.
      if (cameFromBeta) get().setFirstRunComplete();
      set({ settings, serviceOnline, ready: true });
    },

    startService: async () => {
      if (get().serviceStart === 'starting') return;
      set({ serviceStart: 'starting' });
      try {
        await api.launchService();
        // O serviço leva alguns segundos para responder depois da permissão.
        for (let i = 0; i < SERVICE_START_TRIES; i++) {
          if (await api.ping()) return set({ serviceOnline: true, serviceStart: 'idle' });
          await new Promise(done => setTimeout(done, SERVICE_START_WAIT_MS));
        }
        set({ serviceStart: 'failed' });
      } catch {
        set({ serviceStart: 'failed' });
      }
    },

    fetchSystemInfo: async () => {
      try {
        set({ systemInfo: await api.getSystemInfo() });
      } catch {
        set({ systemInfo: null });
      }
    },

    updateSettings: patch => {
      set(st => ({ settings: { ...st.settings, ...patch } }));
      if (!isTauri) return;
      clearTimeout(saveTimer);
      saveTimer = window.setTimeout(save, SAVE_DELAY_MS);
    },

    retrySave: save,

    setFirstRunComplete: () => {
      localStorage.setItem('framelode_onboarded', '1');
      set({ isFirstRun: false });
    },

    acceptTelemetryConsent: () => {
      localStorage.setItem('framelode_consent', '1');
      set({ telemetryConsent: true });
    },
  };
});
