import type { OverlayPosition } from './api';

// Mola com amortecimento crítico: assenta sem quicar e aceita qualquer velocidade inicial.
const OMEGA = 20; // 1/s, assenta em cerca de 400 ms

/** Distância até o destino depois de `t` segundos, partindo de `x0` px a `v0` px/s.
 *  A velocidade é limitada pela distância: acima disso até a mola crítica passa do ponto. */
export function springAt(x0: number, v0: number, t: number): number {
  const max = OMEGA * Math.abs(x0);
  const v = Math.max(-max, Math.min(max, v0));
  return (x0 + (v + OMEGA * x0) * t) * Math.exp(-OMEGA * t);
}

/** Quanto o embalo ainda levaria o objeto, em px, se ele deslizasse livre. */
export function project(velocity: number): number {
  return velocity * 0.18;
}

/** Canto mais próximo de um ponto dentro da área. */
export function nearestCorner(x: number, y: number, width: number, height: number): OverlayPosition {
  return `${y < height / 2 ? 'Top' : 'Bottom'}${x < width / 2 ? 'Left' : 'Right'}`;
}
