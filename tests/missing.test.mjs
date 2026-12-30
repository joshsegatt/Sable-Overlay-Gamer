import test from 'node:test';
import assert from 'node:assert/strict';
import { format, whyMissing } from '../src/lib/missing.ts';

const snapshot = patch => ({ timestamp: '2026-12-30T12:00:00Z', frame_source_online: true, sensor_source_online: true, ...patch });

test('cada falta de dado tem o motivo certo', () => {
  assert.equal(whyMissing(null, 'gpu'), 'Serviço desligado');
  assert.equal(whyMissing(snapshot({ timestamp: null }), 'frames'), 'Primeira leitura em instantes');
  assert.equal(whyMissing(snapshot(), 'frames'), 'Nenhum jogo desenhando quadros');
  assert.equal(whyMissing(snapshot({ frame_source_online: false }), 'frames'), 'Serviço sem permissão de administrador');
  assert.equal(whyMissing(snapshot({ sensor_source_online: false }), 'gpuTemp'), 'PresentMon não respondeu');
  assert.equal(whyMissing(snapshot(), 'gpuTemp'), 'A placa não informa');
});

test('ausência nunca vira zero, e zero medido continua zero', () => {
  assert.equal(format(null, 0, '%'), '—');
  assert.equal(format(0, 0, '%'), '0%');
});
