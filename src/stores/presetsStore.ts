// stores/presetsStore.ts — Optimization presets state

import { create } from 'zustand';
import { api } from '../lib/api';
import type { Preset } from '../lib/api';

interface PresetsStore {
  presets: Preset[];
  isLoading: boolean;
  error: string | null;
  applyingId: string | null;
  rollingBackId: string | null;

  fetch: () => Promise<void>;
  apply: (presetId: string) => Promise<void>;
  rollback: (presetId: string) => Promise<void>;
}

export const usePresetsStore = create<PresetsStore>((set) => ({
  presets: [],
  isLoading: false,
  error: null,
  applyingId: null,
  rollingBackId: null,

  fetch: async () => {
    set({ isLoading: true });
    try {
      set({ presets: await api.getPresets(), error: null, isLoading: false });
    } catch (e) {
      set({ error: String(e), isLoading: false });
    }
  },

  apply: async (presetId) => {
    set({ applyingId: presetId });
    try {
      await api.applyPreset(presetId);
      // Update local state optimistically
      set((s) => ({
        presets: s.presets.map((p) =>
          p.id === presetId ? { ...p, is_applied: true } : p
        ),
        applyingId: null,
      }));
    } catch (e) {
      set({ applyingId: null });
      throw e;
    }
  },

  rollback: async (presetId) => {
    set({ rollingBackId: presetId });
    try {
      await api.rollbackPreset(presetId);
      set((s) => ({
        presets: s.presets.map((p) =>
          p.id === presetId ? { ...p, is_applied: false } : p
        ),
        rollingBackId: null,
      }));
    } catch (e) {
      set({ rollingBackId: null });
      throw e;
    }
  },
}));
