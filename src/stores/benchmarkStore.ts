// stores/benchmarkStore.ts — Benchmark sessions state

import { create } from 'zustand';
import { api } from '../lib/api';
import type { BenchmarkSession, BottleneckDiagnosis } from '../lib/api';

interface BenchmarkStore {
  sessions: BenchmarkSession[];
  error: string | null;
  isBenchmarking: boolean;
  report: BottleneckDiagnosis[] | null;
  reportError: string | null;

  fetch: () => Promise<void>;
  startBenchmark: (gameId: string | null) => Promise<void>;
  stopBenchmark: () => Promise<void>;
  fetchReport: (sessionId: string) => Promise<void>;
}

export const useBenchmarkStore = create<BenchmarkStore>((set, get) => ({
  sessions: [],
  error: null,
  isBenchmarking: false,
  report: null,
  reportError: null,

  fetch: async () => {
    try {
      set({ sessions: await api.getBenchmarkSessions(), error: null });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  startBenchmark: async (gameId) => {
    try {
      await api.startBenchmark(gameId);
      set({ isBenchmarking: true, error: null });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  stopBenchmark: async () => {
    try {
      await api.stopBenchmark();
      set({ isBenchmarking: false });
      await get().fetch();
    } catch (e) {
      // Sem o serviço a gravação já se perdeu; não há o que parar.
      set({ isBenchmarking: false, error: String(e) });
    }
  },

  fetchReport: async (sessionId) => {
    set({ report: null, reportError: null });
    try {
      set({ report: await api.getBottleneckReport(sessionId) });
    } catch (e) {
      set({ reportError: String(e) });
    }
  },
}));
