// stores/gamesStore.ts — Detected games state

import { create } from 'zustand';
import { api } from '../lib/api';
import type { GameEntry } from '../lib/api';

interface GamesStore {
  games: GameEntry[];
  isLoading: boolean;
  error: string | null;
  fetch: () => Promise<void>;
}

export const useGamesStore = create<GamesStore>((set) => ({
  games: [],
  isLoading: false,
  error: null,

  fetch: async () => {
    set({ isLoading: true });
    try {
      set({ games: await api.getGames(), error: null, isLoading: false });
    } catch (e) {
      set({ error: String(e), isLoading: false });
    }
  },
}));
