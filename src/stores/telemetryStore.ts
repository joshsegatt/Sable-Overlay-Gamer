// Leituras ao vivo. Sem resposta do serviço, `snapshot` é nulo: valor velho não fica na tela.

import { create } from 'zustand';
import { api } from '../lib/api';
import type { TelemetrySnapshot } from '../lib/api';

interface TelemetryStore {
  snapshot: TelemetrySnapshot | null;
  history: TelemetrySnapshot[];
  pollingInterval: number | null;

  startPolling: (intervalMs: number) => void;
  stopPolling: () => void;
  fetch: () => Promise<void>;
}

export const useTelemetryStore = create<TelemetryStore>((set, get) => ({
  snapshot: null,
  history: [],
  pollingInterval: null,

  fetch: async () => {
    try {
      const snapshot = await api.getTelemetry();
      set(st => ({ snapshot, history: [...st.history.slice(-59), snapshot] }));
    } catch {
      set({ snapshot: null, history: [] });
    }
  },

  startPolling: intervalMs => {
    get().stopPolling();
    get().fetch();
    set({ pollingInterval: window.setInterval(() => get().fetch(), intervalMs) });
  },

  stopPolling: () => {
    const id = get().pollingInterval;
    if (id !== null) clearInterval(id);
    set({ pollingInterval: null });
  },
}));
