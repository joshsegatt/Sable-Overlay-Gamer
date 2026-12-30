import { useLayoutEffect, useRef, type CSSProperties, type PointerEvent } from 'react';
import type { OverlayConfig, OverlayPosition } from '../lib/api';
import { nearestCorner, project, springAt } from '../lib/spring';
import s from './CaptionHud.module.css';

export type Moment = 'normal' | 'travada' | 'completo';

interface CaptionHudProps {
  config: OverlayConfig;
  moment: Moment;
  /** Miniatura: menos linhas, em tamanho legível. */
  compact?: boolean;
  /** Com esta função a HUD pode ser arrastada. */
  onMove?: (position: OverlayPosition) => void;
}

const SETTLE_S = 0.5;
const STEPS = 40;

/** A placa pintada: nas linhas é o texto, porque a margem dele muda de lado. */
const painted = (plate: HTMLElement) => (plate.querySelector('span') ?? plate).getBoundingClientRect();

function lines(config: OverlayConfig, moment: Moment) {
  const full = moment === 'completo';
  const gpu = [config.show_gpu_usage && '97%', config.show_gpu_temp && !config.streamer_mode && '64 °C'].filter(Boolean).join(', ');
  return [
    { id: 'what', text: '[travada de 84 ms]', on: moment === 'travada', accent: true },
    { id: 'why', text: 'Provável: o jogo preparava gráficos novos.', on: moment === 'travada' },
    { id: 'low', text: 'Piores momentos 118 FPS', on: full },
    { id: 'ft', text: 'Tempo por quadro 7,0 ms', on: full && config.show_frametime },
    { id: 'gpu', text: `GPU ${gpu}`, on: full && gpu !== '' },
    { id: 'cpu', text: 'CPU 38%', on: full && config.show_cpu_usage },
    { id: 'vram', text: 'VRAM 8,4 de 16 GB', on: full && config.show_vram },
    { id: 'ram', text: 'RAM 18,2 de 32 GB', on: full && config.show_ram },
  ];
}

export function CaptionHud({ config, moment, compact, onMove }: CaptionHudProps) {
  const hud = useRef<HTMLDivElement>(null);
  const moving = useRef<Animation[]>([]);
  const fading = useRef<Animation[]>([]);
  const drag = useRef<{ x: number; y: number; samples: { x: number; y: number; t: number }[] } | null>(null);

  const plates = () => [...hud.current!.querySelectorAll<HTMLElement>('[data-plate]')];

  /** Volta a opacidade ao normal a partir do ponto em que o esmaecer estiver. */
  const showNow = () => {
    fading.current.forEach(a => {
      const el = (a.effect as KeyframeEffect).target as HTMLElement;
      const opacity = getComputedStyle(el).opacity;
      a.cancel();
      if (opacity !== '1') el.animate([{ opacity }, { opacity: 1 }], 100);
    });
    fading.current = [];
  };

  /** Pega o HUD no meio do caminho: o número fica onde está e as legendas se arrumam em volta dele. */
  const gather = () => {
    const items = plates();
    const before = items.map(painted);
    moving.current.forEach(a => a.cancel());
    const [number, ...rest] = items.map((p, i) => {
      const after = painted(p);
      return { x: before[i].left - after.left, y: before[i].top - after.top };
    });
    hud.current!.style.translate = `${number.x}px ${number.y}px`;
    moving.current = rest.map(({ x, y }, i) => items[i + 1].animate(
      [{ translate: `${x - number.x}px ${y - number.y}px` }, { translate: '0px 0px' }],
      { duration: 150, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    ));
    return number;
  };

  /** Muda o canto e leva cada placa de onde ela está até o lugar novo. */
  const settle = (position: OverlayPosition, vx = 0, vy = 0) => {
    const el = hud.current!;
    const items = plates();
    const before = items.map(painted);
    const opacity = items.map(p => getComputedStyle(p).opacity);
    [...moving.current, ...fading.current].forEach(a => a.cancel());
    moving.current = [];
    fading.current = [];
    el.style.translate = '';
    const flips = el.dataset.position!.startsWith('Top') !== position.startsWith('Top');
    el.dataset.position = position;

    const travel = items.map((p, i) => {
      const after = painted(p);
      return { x: before[i].left - after.left, y: before[i].top - after.top };
    });
    if (travel.every(({ x, y }) => Math.hypot(x, y) < 1)) return;

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      fading.current = [el.animate([{ opacity: 0 }, { opacity: 1 }], 150)];
      return;
    }
    // A mola vira quadros prontos para o compositor: não depende da página estar livre.
    moving.current = items.map((p, i) => p.animate(
      Array.from({ length: STEPS + 1 }, (_, k) => {
        const t = (k / STEPS) * SETTLE_S;
        return { translate: k === STEPS ? '0px 0px' : `${springAt(travel[i].x, vx, t)}px ${springAt(travel[i].y, vy, t)}px` };
      }),
      SETTLE_S * 1000,
    ));
    // Entre cima e baixo a ordem da pilha inverte: a legenda apaga no caminho para não cruzar o número.
    if (flips) {
      fading.current = items.slice(1).map((p, i) => p.animate(
        [{ opacity: opacity[i + 1] }, { opacity: 0, offset: 0.06 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }],
        SETTLE_S * 1000,
      ));
    }
  };

  useLayoutEffect(() => {
    const el = hud.current!;
    if (!onMove || !el.dataset.position) el.dataset.position = config.position;
    else if (el.dataset.position !== config.position) settle(config.position);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.position]);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = gather();
    showNow();
    drag.current = { x: e.clientX - x, y: e.clientY - y, samples: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }] };
  };

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    d.samples = [...d.samples.filter(p => e.timeStamp - p.t < 80), { x: e.clientX, y: e.clientY, t: e.timeStamp }];
    hud.current!.style.translate = `${e.clientX - d.x}px ${e.clientY - d.y}px`;
  };

  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    // Quem segura parado antes de soltar não tem embalo.
    const first = d.samples.find(p => e.timeStamp - p.t < 80);
    const dt = first ? (e.timeStamp - first.t) / 1000 : 0;
    const vx = dt > 0.005 ? (e.clientX - first!.x) / dt : 0;
    const vy = dt > 0.005 ? (e.clientY - first!.y) / dt : 0;

    const stage = hud.current!.parentElement!.getBoundingClientRect();
    const fps = plates()[0].getBoundingClientRect();
    const corner = nearestCorner(
      fps.left + fps.width / 2 - stage.left + project(vx),
      fps.top + fps.height / 2 - stage.top + project(vy),
      stage.width, stage.height,
    );
    settle(corner, vx, vy);
    if (corner !== config.position) onMove!(corner);
  };

  return (
    <div
      ref={hud}
      className={`${s.hud} ${onMove ? s.draggable : ''} ${compact ? s.compact : ''}`}
      style={{ '--scale': config.scale } as CSSProperties}
      {...(onMove && { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up })}
    >
      <div className={s.fps} data-plate>
        <b>{moment === 'travada' ? 96 : 142}</b> FPS
      </div>
      {(compact ? lines(config, moment).filter(l => l.on && l.id !== 'why').slice(0, 2) : lines(config, moment)).map(line => (
        <div key={line.id} className={s.line} data-plate={line.on || undefined} data-on={line.on} aria-hidden={!line.on}>
          <div>
            <span className={line.accent ? s.accent : undefined}>{line.text}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
