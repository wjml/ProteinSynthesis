/**
 * src/server/analyze_worker.js
 * Worker Thread isolado para execução de analyzeSequence() fora do event-loop HTTP,
 * protegendo múltiplos usuários simultâneos contra bloqueio de CPU.
 */

import { parentPort } from 'node:worker_threads';
import { analyzeSequence } from '../api/bioinformatics.js';

if (parentPort) {
  parentPort.on('message', (msg) => {
    const { id, sequence, geneticCode } = msg || {};
    try {
      const result = analyzeSequence(sequence, { geneticCode });
      parentPort.postMessage({ id, result });
    } catch (err) {
      parentPort.postMessage({ id, error: err?.message || 'Erro ao analisar sequência.' });
    }
  });
}
