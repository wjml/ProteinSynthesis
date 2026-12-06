import { analyzeSequence } from '../shared/bioinformatics.js';

self.addEventListener('message', (event) => {
  const { id, sequence, geneticCode } = event.data || {};
  try {
    const result = analyzeSequence(String(sequence || ''), { geneticCode: geneticCode === 'mito_vert' ? 'mito_vert' : 'standard' });
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: err?.message || 'Erro no Web Worker bioinformático' });
  }
});
