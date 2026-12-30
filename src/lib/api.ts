// Toda conversa com o Rust passa por aqui. `tests/contract.test.mjs` compara
// nomes, argumentos e retornos com `src-tauri/src/lib.rs`.

import { invoke } from '@tauri-apps/api/core';
import { SERVICE_OFFLINE } from './contract';
import type {
  AppSettings, BenchmarkSession, BottleneckDiagnosis, GameEntry, Preset, SystemInfo, TelemetrySnapshot,
} from './contract';

export type * from './contract';

export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** Só para o navegador, sem o Rust; no app os ajustes vêm do disco. */
export const defaultSettings = (): AppSettings => ({
  launch_on_startup: false,
  start_minimized: false,
  auto_apply_presets: false,
  telemetry_interval_ms: 1000,
  overlay: {
    enabled: true, position: 'TopLeft', scale: 1.0, opacity: 0.85,
    show_fps: true, show_frametime: true, show_gpu_usage: true, show_cpu_usage: true,
    show_gpu_temp: true, show_vram: false, show_ram: false, streamer_mode: false, bg_fill: true,
  },
  expert_mode: false,
  theme: 'dark',
});

/** Falha com texto; `SERVICE_OFFLINE` quando o serviço não responde. */
async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (!isTauri) throw SERVICE_OFFLINE;
  return invoke<T>(command, args);
}

export interface UpdateCheckResult {
  available: boolean;
  version?: string;
  body?: string;
  error?: string;
}

export const api = {
  ping: () => call<boolean>('cmd_ping'),
  getTelemetry: () => call<TelemetrySnapshot>('cmd_get_telemetry'),
  getSystemInfo: () => call<SystemInfo>('cmd_get_system_info'),
  getGames: () => call<GameEntry[]>('cmd_get_games'),
  getPresets: () => call<Preset[]>('cmd_get_presets'),
  applyPreset: (presetId: string) => call<void>('cmd_apply_preset', { presetId }),
  rollbackPreset: (presetId: string) => call<void>('cmd_rollback_preset', { presetId }),
  getBenchmarkSessions: () => call<BenchmarkSession[]>('cmd_get_benchmark_sessions'),
  startBenchmark: (gameId: string | null) => call<void>('cmd_start_benchmark', { gameId }),
  stopBenchmark: () => call<void>('cmd_stop_benchmark'),
  getBottleneckReport: (sessionId: string) => call<BottleneckDiagnosis[]>('cmd_get_bottleneck_report', { sessionId }),
  getSettings: () => call<AppSettings>('cmd_get_settings'),
  cameFromBeta: () => call<boolean>('cmd_came_from_beta'),
  saveSettings: (settings: AppSettings) => call<void>('cmd_save_settings', { settings }),
  launchService: () => call<void>('cmd_launch_service'),

  checkForUpdate: async (): Promise<UpdateCheckResult> => {
    try {
      const { check } = await import('@tauri-apps/plugin-updater');
      const update = await check();
      if (update) {
        return { available: true, version: update.version, body: update.body ?? undefined };
      }
      return { available: false };
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      return { available: false, error };
    }
  },
} as const;
