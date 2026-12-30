import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTelemetryStore } from '../stores/telemetryStore';
import { usePresetsStore } from '../stores/presetsStore';
import { useAppStore } from '../stores/appStore';
import { FrametimeChart } from '../components/FrametimeChart';
import { whyMissing, type Reading } from '../lib/missing';
import s from './Dashboard.module.css';

export function Dashboard() {
  const navigate = useNavigate();
  const { snapshot, history, startPolling, stopPolling } = useTelemetryStore();
  const { presets, fetch: fetchPresets } = usePresetsStore();
  const { serviceOnline, serviceStart, startService, systemInfo, fetchSystemInfo } = useAppStore();
  const intervalMs = useAppStore(st => st.settings.telemetry_interval_ms);
  const launchingService = serviceStart === 'starting';

  useEffect(() => {
    startPolling(intervalMs);
    return () => stopPolling();
  }, [startPolling, stopPolling, intervalMs]);

  // O serviço pode ligar com a tela já aberta.
  useEffect(() => {
    fetchPresets();
    fetchSystemInfo();
  }, [fetchPresets, fetchSystemInfo, serviceOnline]);

  const fps       = snapshot?.frames.fps_avg ?? null;
  const fps1Low   = snapshot?.frames.fps_1_percent_low ?? null;
  const ftAvg     = snapshot?.frames.frametime_avg_ms ?? null;
  const gpuUsage  = snapshot?.gpu.gpu_usage_pct ?? null;
  const gpuTemp   = snapshot?.gpu.gpu_temp_c ?? null;
  const cpuUsage  = snapshot?.cpu.usage_pct ?? null;
  const cpuTemp   = snapshot?.cpu.temp_c ?? null;
  const game      = snapshot?.frames.target_process ?? null;
  const why = (reading: Reading) => whyMissing(snapshot, reading);

  const appliedPresets = presets.filter(p => p.is_applied);
  const activePreset   = appliedPresets[0] ?? null;

  const frametimeData = history
    .map((h, i) => ({ t: i * intervalMs, ft: h.frames.frametime_avg_ms }))
    .filter((d): d is { t: number; ft: number } => d.ft !== null);

  const gpuName = systemInfo?.gpu?.name ?? null;
  const cpuName = systemInfo?.cpu_name ?? null;

  return (
    <main className={s.page}>
      <div className={s.mainPanel}>
        {/* Service offline banner */}
        {!serviceOnline && (
          <div className={s.offlineBanner}>
            <div className={s.offlineBannerLeft}>
              <div className={s.offlineBannerDot} />
              <div className={s.offlineBannerTextGroup}>
                <span className={s.offlineBannerText}>SERVICE OFFLINE</span>
                <span className={s.offlineBannerSub}>{serviceStart === 'failed'
                  ? 'O serviço não ligou. Confirme a permissão de administrador e tente de novo.'
                  : 'Telemetria e otimizações indisponíveis no momento.'}</span>
              </div>
            </div>
            <button
              className={s.offlineBannerBtn}
              onClick={startService}
              disabled={launchingService}
            >
              {launchingService ? (
                <>
                  <span className={s.spinner} />
                  INICIANDO...
                </>
              ) : 'EXECUTAR SERVIÇO'}
            </button>
          </div>
        )}

        {/* Bento Grid layout */}
        <div className={s.bentoGrid}>
          {/* Hero Tile: FPS */}
          <div className={`${s.tile} ${s.heroTile}`}>
            <div className={s.heroHeader}>
              <span className={s.heroTitle}>Frame Rate</span>
              {fps !== null && <div className={s.badgeReady}>LIVE TELEMETRY</div>}
            </div>
            <div className={s.heroValue}>
              {fps?.toFixed(0) ?? '—'}
              <span className={s.unit}>FPS</span>
            </div>
            <div className={s.hwSub} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {fps !== null && <div className={s.statusDot} style={{ background: fps > 60 ? 'var(--color-accent)' : '#ffcc00' }} />}
              {fps1Low !== null ? `1% LOW: ${fps1Low.toFixed(0)} FPS` : <span className={s.reason}>{why('frames')}</span>}
            </div>
          </div>

          {/* Hardware Stats Tile */}
          <div className={`${s.tile} ${s.hwTile}`}>
            <span className={s.heroTitle}>Hardware Monitor</span>
            <div className={s.hwList}>
              <div className={s.hwItem}>
                <div className={s.hwInfo}>
                  <span className={s.hwLabel}>GPU — {gpuName?.split(' ').slice(-1)[0] ?? 'Graphics'}</span>
                  <div className={s.barContainer}>
                    <div className={s.barFill} style={{ width: `${gpuUsage ?? 0}%` }} />
                  </div>
                  {gpuUsage === null
                    ? <span className={s.reason}>{why('gpu')}</span>
                    : gpuTemp === null && <span className={s.reason}>Temperatura: {why('gpuTemp').toLowerCase()}</span>}
                </div>
                <div className={s.hwStat}>
                  <span className={s.hwValue}>{gpuUsage === null ? '—' : `${gpuUsage.toFixed(0)}%`}</span>
                  <div className={s.hwSub}>{gpuTemp === null ? '—' : `${gpuTemp.toFixed(0)}°C`}</div>
                </div>
              </div>
              <div className={s.hwItem}>
                <div className={s.hwInfo}>
                  <span className={s.hwLabel}>CPU — {cpuName?.split(' ').slice(0, 2).join(' ') ?? 'Processor'}</span>
                  <div className={s.barContainer}>
                    <div className={s.barFill} style={{ width: `${cpuUsage ?? 0}%` }} />
                  </div>
                  {cpuUsage === null
                    ? <span className={s.reason}>{why('cpu')}</span>
                    : cpuTemp === null && <span className={s.reason}>Temperatura: {why('cpuTemp').toLowerCase()}</span>}
                </div>
                <div className={s.hwStat}>
                  <span className={s.hwValue}>{cpuUsage === null ? '—' : `${cpuUsage.toFixed(0)}%`}</span>
                  <div className={s.hwSub}>{cpuTemp === null ? '—' : `${cpuTemp.toFixed(0)}°C`}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Performance Meta Tile */}
          <div className={s.tile}>
            <span className={s.heroTitle}>LATENCY</span>
            <div className={s.hwStat} style={{ textAlign: 'left', marginTop: 'auto' }}>
              <span className={s.hwValue}>{ftAvg?.toFixed(1) ?? '—'}</span>
              <span className={s.unit}>ms</span>
              {ftAvg !== null ? <div className={s.hwSub}>FRAME DELIVERY TIME</div> : <div className={s.reason}>{why('frames')}</div>}
            </div>
          </div>

          {/* Preset Tile */}
          <div className={s.tile} style={{ background: 'rgba(0, 212, 192, 0.05)', borderColor: 'rgba(0, 212, 192, 0.2)' }}>
            <span className={s.heroTitle} style={{ color: 'var(--color-accent)' }}>PROFILE ATIVO</span>
            <div style={{ marginTop: 'auto' }}>
              <div className={s.hwName} style={{ fontSize: '15px', fontWeight: 700, letterSpacing: '0.05em', color: 'var(--color-accent)' }}>
                {serviceOnline ? activePreset?.name.toUpperCase() ?? 'NENHUM' : '—'}
              </div>
              {serviceOnline ? <div className={s.hwSub}>ENGINE OPTIMIZATION</div> : <div className={s.reason}>Serviço desligado</div>}
            </div>
          </div>

          {/* Stability Chart Tile */}
          <div className={`${s.tile} ${s.chartTile}`}>
            <div className={s.chartHeader}>
              <span className={s.heroTitle}>Stability Analysis</span>
              {serviceOnline && <div className={s.badgeReady}>PRECISION POLLING</div>}
            </div>
            <div style={{ flex: 1, minHeight: '120px' }}>
              {frametimeData.length > 2 ? (
                <FrametimeChart
                  data={frametimeData}
                  avgFps={fps}
                  p1Low={fps1Low}
                  p01Low={snapshot?.frames.fps_0_1_percent_low ?? null}
                  height={120}
                />
              ) : (
                <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-muted)', fontSize: '12px' }}>
                  {fps === null ? why('frames') : 'Juntando as primeiras leituras'}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel: Actions & Optimization */}
      <div className={s.rightPanel}>
        <div className={s.sectionTitle}>FRAMELODE CORE</div>
        
        <button className={s.optimizeBtn} onClick={() => navigate('/optimizer')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="m12 14 4-4 4 4"/><path d="M12 4v10"/><path d="M20 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4"/><path d="m4 14 4-4 4 4"/>
          </svg>
          OTIMIZAÇÃO RÁPIDA
        </button>

        <div className={s.rightDivider} />

        <div className={s.sectionTitle}>ACTIVE INSTANCE</div>
        <div className={s.presetCard}>
          <div className={s.presetName}>{game ?? '—'}</div>
          <div className={s.hwSub} style={{ marginTop: '4px', fontSize: '11px', lineHeight: '1.4' }}>
            {game ? `Nível de risco: ${activePreset?.risk ?? 'nenhuma otimização aplicada'}` : <span className={s.reason}>{why('frames')}</span>}
          </div>
        </div>

        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button className={s.configBtn} onClick={() => navigate('/settings')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>
            </svg>
            CONFIGURAÇÕES DO SISTEMA
          </button>
          <div className={s.hwSub} style={{ textAlign: 'center', opacity: 0.5 }}>Framelode Beta v0.1.0</div>
        </div>
      </div>
    </main>
  );
}

