import { SERVICE_OFFLINE } from './contract.ts';
import type { TelemetrySnapshot } from './contract';

export type Reading = 'frames' | 'gpu' | 'gpuTemp' | 'cpu' | 'cpuTemp';

/** Por que uma leitura aparece como “—”. Só chame quando o valor faltar. */
export function whyMissing(snapshot: TelemetrySnapshot | null, reading: Reading): string {
  if (!snapshot) return 'Serviço desligado';
  // O serviço acabou de ligar e ainda não fez a primeira leitura.
  if (!snapshot.timestamp) return 'Primeira leitura em instantes';
  switch (reading) {
    case 'frames':
      return snapshot.frame_source_online ? 'Nenhum jogo desenhando quadros' : 'Serviço sem permissão de administrador';
    case 'cpuTemp':
      return 'Exige um driver extra';
    case 'cpu':
      return 'O Windows não informou';
    case 'gpu':
    case 'gpuTemp':
      return snapshot.sensor_source_online ? 'A placa não informa' : 'PresentMon não respondeu';
  }
}

/** Texto para as telas que ainda estão em inglês. */
export function explain(error: string): string {
  return error === SERVICE_OFFLINE ? 'The Framelode service is off.' : error;
}

/** Número medido, ou “—”: ausência nunca vira zero. */
export function format(value: number | null, digits = 0, unit = ''): string {
  return value === null ? '—' : `${value.toFixed(digits)}${unit}`;
}
