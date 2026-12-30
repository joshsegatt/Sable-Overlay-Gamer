import { useState, type CSSProperties } from 'react';
import { useAppStore } from '../stores/appStore';
import type { OverlayConfig as Config, OverlayPosition } from '../lib/api';
import { AppBar } from '../components/AppBar';
import { CaptionHud, type Moment } from '../components/CaptionHud';
import scene from '../assets/cena.svg';
import '../tokens/legenda.css';
import s from './OverlayConfig.module.css';

const MOMENTS: { id: Moment; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'travada', label: 'Travada' },
  { id: 'completo', label: 'Completo' },
];

const POSITIONS: { id: OverlayPosition; label: string }[] = [
  { id: 'TopLeft', label: 'Superior esquerdo' },
  { id: 'TopRight', label: 'Superior direito' },
  { id: 'BottomLeft', label: 'Inferior esquerdo' },
  { id: 'BottomRight', label: 'Inferior direito' },
];

const METRICS = [
  ['show_frametime', 'Tempo por quadro'],
  ['show_gpu_usage', 'Uso da GPU'],
  ['show_gpu_temp', 'Temperatura da GPU'],
  ['show_cpu_usage', 'Uso da CPU'],
  ['show_vram', 'VRAM'],
  ['show_ram', 'RAM'],
] as const;

function Switch({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={s.row}>
      {label}
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
    </label>
  );
}

export function OverlayConfig() {
  const { settings: { overlay: config }, serviceOnline, serviceStart, startService, updateSettings, saveFailed, retrySave } = useAppStore();
  const [moment, setMoment] = useState<Moment>('travada');

  const update = (patch: Partial<Config>) =>
    updateSettings({ overlay: { ...useAppStore.getState().settings.overlay, ...patch } });

  const size = Math.round(config.scale * 100);

  return (
    <div className="legenda" lang="pt-BR">
      <AppBar />
      <main className={s.main}>
        <section className={s.preview} aria-label="Prévia do HUD">
          <div className={s.stage}>
            <img src={scene} alt="" draggable={false} />
            {config.enabled
              ? <CaptionHud config={config} moment={moment} onMove={position => update({ position })} />
              : <p className={s.off}>HUD desligado</p>}
          </div>
          <p className={s.sample}>Prévia do novo visual, com dados de exemplo.</p>
          <div className={s.moments} role="radiogroup" aria-label="Momento mostrado na prévia">
            {MOMENTS.map(({ id, label }) => (
              <label key={id}>
                <input type="radio" name="moment" disabled={!config.enabled} checked={moment === id} onChange={() => setMoment(id)} />
                <span className={s.thumb} aria-hidden="true">
                  <img src={scene} alt="" draggable={false} />
                  {config.enabled && <CaptionHud config={{ ...config, position: 'TopLeft' }} moment={id} compact />}
                </span>
                {label}
              </label>
            ))}
          </div>
        </section>

        <aside className={s.settings}>
          <h1>HUD</h1>
          <p className={s.lead}>Arraste o HUD na prévia para mudar de canto.</p>

          <div role="status">
            {saveFailed && (
              <div className={s.notice}>
                <p>A última mudança não foi aplicada.</p>
                <button onClick={retrySave}>Tentar de novo</button>
              </div>
            )}
            {!serviceOnline && (
              <div className={s.notice}>
                <p>
                  {serviceStart === 'failed'
                    ? 'O serviço não ligou. Confirme a permissão de administrador e tente de novo.'
                    : 'O serviço está desligado, então o HUD não aparece no jogo.'}
                </p>
                <button onClick={startService} disabled={serviceStart === 'starting'}>
                  {serviceStart === 'starting' ? 'Ligando…' : 'Ligar serviço'}
                </button>
              </div>
            )}
          </div>

          <div className={s.group}>
            <Switch label="Mostrar o HUD" checked={config.enabled} onChange={enabled => update({ enabled })} />
            <Switch label="Modo streamer" checked={config.streamer_mode} onChange={v => update({ streamer_mode: v })} />
            <p className={s.hint}>Esconde a temperatura da GPU.</p>
          </div>

          <div className={s.group}>
            <div className={s.row}>
              <span id="canto">Posição</span>
              <div className={s.corners} role="radiogroup" aria-labelledby="canto">
                {POSITIONS.map(({ id, label }) => (
                  <input
                    key={id} type="radio" name="position" aria-label={label} title={label}
                    checked={config.position === id} onChange={() => update({ position: id })}
                  />
                ))}
              </div>
            </div>
            <label className={s.size}>
              Tamanho
              <output>{size}%</output>
              <input
                type="range" min={80} max={160} step={5} value={size}
                style={{ '--fill': `${(size - 80) / 0.8}%` } as CSSProperties}
                onChange={e => update({ scale: Number(e.target.value) / 100 })}
              />
            </label>
          </div>

          <div className={s.group}>
            <h2>No modo completo</h2>
            {METRICS.map(([key, label]) => {
              const hidden = key === 'show_gpu_temp' && config.streamer_mode;
              return <Switch key={key} label={label} checked={config[key] && !hidden} disabled={hidden} onChange={v => { update({ [key]: v }); setMoment('completo'); }} />;
            })}
          </div>
        </aside>
      </main>
    </div>
  );
}
