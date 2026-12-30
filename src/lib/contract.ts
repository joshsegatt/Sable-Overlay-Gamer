// Gerado de crates/framelode-core. Não edite: rode `UPDATE_CONTRACT=1 cargo test -p framelode-core contract`.

export const SERVICE_OFFLINE = "service-offline";

export type GamePlatform = "Steam" | "Epic" | "Gog" | "Ea" | "BattleNet" | "Ubisoft" | "Custom";

export type GameEntry = { id: string, name: string, exe_path: string, icon_path: string | null, platform: GamePlatform, last_played: string | null, install_size_mb: number | null, preset_id: string | null, };

export type GpuVendor = "Nvidia" | "Amd" | "Intel" | "Unknown";

export type GpuInfo = { vendor: GpuVendor, name: string, driver_version: string, vram_total_mb: number, };

export type GpuMetrics = { gpu_usage_pct: number | null, gpu_temp_c: number | null, vram_used_mb: number | null, vram_total_mb: number | null, core_clock_mhz: number | null, memory_clock_mhz: number | null, power_draw_w: number | null, power_limit_w: number | null, fan_speed_pct: number | null, is_power_limited: boolean | null, is_thermal_limited: boolean | null, };

export type CpuMetrics = { usage_pct: number | null, temp_c: number | null, frequency_mhz: number | null, core_count: number | null, logical_count: number | null, name: string | null, };

export type FrameMetrics = { fps_avg: number | null, fps_1_percent_low: number | null, fps_0_1_percent_low: number | null, frametime_avg_ms: number | null, frametime_p99_ms: number | null, frametime_stddev_ms: number | null, 
/**
 * Last N frame times in ms for sparkline rendering (capped at 360 for transfer)
 */
frametime_history: Array<number>, target_process: string | null, };

export type TelemetrySnapshot = { timestamp: string | null, gpu: GpuMetrics, cpu: CpuMetrics, frames: FrameMetrics, ram_used_mb: number | null, ram_total_mb: number | null, 
/**
 * Falso quando o Windows não deixou medir os quadros.
 */
frame_source_online: boolean, 
/**
 * Falso quando o PresentMon, que lê os sensores da placa, não respondeu.
 */
sensor_source_online: boolean, };

export type RiskLevel = "Low" | "Medium" | "High";

export type PresetChange = { "SetPowerPlan": { plan_guid: string, plan_name: string, } } | { "SetProcessPriority": { priority: number, } } | { "SetCpuAffinity": { mask: number, } } | { "SetHags": { enabled: boolean, } } | "DisableGameDvr" | "DisableGameBar" | "EnableGameMode" | { "ThrottleBackgroundProcesses": { threshold_cpu_pct: number, } } | { "NvidiaDrsSetting": { setting_id: number, value: number, description: string, } } | { "SetPrioritySeparation": { value: number, } } | "DisableSearchIndexer";

export type Preset = { id: string, name: string, description: string, risk: RiskLevel, changes: Array<PresetChange>, is_bundled: boolean, is_applied: boolean, };

export type BenchmarkMetricsSet = { fps_avg: number | null, fps_1pct_low: number | null, frametime_avg_ms: number | null, frametime_p99_ms: number | null, gpu_usage_pct: number | null, cpu_usage_pct: number | null, vram_used_mb: number | null, gpu_temp_c: number | null, };

export type BenchmarkSession = { id: string, game_id: string, game_name: string, timestamp: string, duration_secs: number, preset_applied: string | null, before: BenchmarkMetricsSet | null, after: BenchmarkMetricsSet | null, label: string | null, frametime_history: Array<number>, };

export type BottleneckKind = "GpuBound" | "CpuBound" | "VramPressure" | "ThermalThrottle" | "PowerLimit" | "LowGpuAnomaly" | "BackgroundDrain" | "None";

export type BottleneckDiagnosis = { kind: BottleneckKind, title: string, cause: string, recommendation: string, 
/**
 * 0–100 confidence score
 */
confidence: number, };

export type SystemInfo = { gpu: GpuInfo | null, cpu_name: string | null, cpu_cores: number | null, cpu_threads: number | null, ram_total_mb: number | null, os_version: string | null, hags_enabled: boolean | null, power_plan_name: string | null, power_plan_guid: string | null, };

export type OverlayPosition = "TopLeft" | "TopRight" | "BottomLeft" | "BottomRight";

export type OverlayConfig = { enabled: boolean, position: OverlayPosition, scale: number, opacity: number, show_fps: boolean, show_frametime: boolean, show_gpu_usage: boolean, show_cpu_usage: boolean, show_gpu_temp: boolean, show_vram: boolean, show_ram: boolean, streamer_mode: boolean, bg_fill: boolean, };

export type AppSettings = { launch_on_startup: boolean, start_minimized: boolean, auto_apply_presets: boolean, telemetry_interval_ms: number, overlay: OverlayConfig, expert_mode: boolean, theme: string, };
