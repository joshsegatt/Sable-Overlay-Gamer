import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBenchmarkStore } from '../stores/benchmarkStore';
import { useAppStore } from '../stores/appStore';
import { explain, format } from '../lib/missing';
import s from './shared.module.css';

function formatDuration(durationSecs: number): string {
  return durationSecs < 60 ? `${durationSecs}s` : `${Math.floor(durationSecs / 60)}m ${durationSecs % 60}s`;
}

export function Benchmarks() {
  const navigate = useNavigate();
  const { sessions, isBenchmarking, error, fetch, startBenchmark, stopBenchmark } = useBenchmarkStore();
  const serviceOnline = useAppStore(st => st.serviceOnline);

  useEffect(() => { fetch(); }, [fetch, serviceOnline]);

  return (
    <main className={s.page}>
      <div className={s.header}>
        <div className={s.headerLeft}>
          <h1 className={s.pageTitle}>Benchmarks</h1>
          <p className={s.pageSubtitle}>{error ? explain(error) : `${sessions.length} session${sessions.length !== 1 ? 's' : ''} recorded`}</p>
        </div>
        <button
          className={isBenchmarking ? s.btnGhost : s.btnPrimary}
          onClick={isBenchmarking ? stopBenchmark : () => startBenchmark(null)}
        >
          {isBenchmarking ? '⏹ Stop' : '⏺ Record'}
        </button>
      </div>

      {sessions.length === 0 && !error && (
        <div className={s.emptyState}>
          <span className={s.emptyIcon}>📊</span>
          <span className={s.emptyText}>No benchmark sessions yet. Hit Record while in-game.</span>
        </div>
      )}

      {sessions.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[...sessions].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).map(session => (
            <button
              key={session.id}
              className={s.card}
              style={{ textAlign: 'left', cursor: 'pointer', border: '1px solid var(--color-border)', background: 'var(--color-bg-surface)', borderRadius: 'var(--radius-md)', padding: 'var(--space-4)' }}
              onClick={() => navigate(`/benchmarks/${session.id}`)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                    {session.game_name ?? 'Unknown game'}
                  </span>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                    {new Date(session.timestamp).toLocaleString()} · {formatDuration(session.duration_secs)}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 16, fontFamily: 'var(--font-mono)', fontSize: 'var(--text-sm)' }}>
                  <span style={{ color: 'var(--color-accent)' }}>{format(session.after?.fps_avg ?? null)} avg</span>
                  <span style={{ color: 'var(--color-warning)' }}>{format(session.after?.fps_1pct_low ?? null)} 1%</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </main>
  );
}
