/**
 * src/server/analyze_pool.js
 * Executor isolado em Worker Thread reutilizável com fila limitada e timeout estrito
 * para POST /api/v1/analyze (anti-CPU DoS).
 */

import { Worker } from 'node:worker_threads';

const WORKER_URL = new URL('./analyze_worker.js', import.meta.url);

export function createAnalyzePool({ timeoutMs = 1_500, maxQueue = 32 } = {}) {
  let worker = null;
  let nextId = 0;
  let activeJob = null;
  const queue = [];
  let closed = false;

  const clearActiveTimer = (job) => {
    if (job && job.timer) {
      clearTimeout(job.timer);
      job.timer = null;
    }
  };

  const destroyWorker = () => {
    if (!worker) return;
    const w = worker;
    worker = null;
    try { w.terminate(); } catch { /* noop */ }
  };

  const pump = () => {
    if (closed || activeJob || queue.length === 0) return;
    const job = queue.shift();
    activeJob = job;

    if (!worker) {
      worker = new Worker(WORKER_URL);
      worker.unref();
      worker.on('message', (msg) => {
        const cur = activeJob;
        if (!cur || msg?.id !== cur.id) return;
        clearActiveTimer(cur);
        activeJob = null;
        if (msg.error) cur.reject(Object.assign(new Error(msg.error), { status: 500, code: 'WORKER_ERROR' }));
        else cur.resolve(msg.result);
        pump();
      });
      worker.on('error', (err) => {
        const cur = activeJob;
        activeJob = null;
        clearActiveTimer(cur);
        destroyWorker();
        if (cur) cur.reject(Object.assign(new Error(err?.message || 'Worker falhou.'), { status: 500, code: 'WORKER_CRASH' }));
        pump();
      });
      worker.on('exit', (code) => {
        if (worker && code !== 0) {
          const cur = activeJob;
          activeJob = null;
          clearActiveTimer(cur);
          worker = null;
          if (cur && !cur.timedOut) {
            cur.reject(Object.assign(new Error('Worker encerrado inesperadamente.'), { status: 500, code: 'WORKER_EXIT' }));
          }
          pump();
        }
      });
    }

    job.timer = setTimeout(() => {
      if (activeJob !== job) return;
      job.timedOut = true;
      activeJob = null;
      destroyWorker();
      job.reject(Object.assign(new Error('Tempo limite de análise excedido.'), { status: 504, code: 'TIMEOUT' }));
      pump();
    }, job.timeoutMs);
    job.timer.unref?.();

    worker.postMessage({ id: job.id, sequence: job.sequence, geneticCode: job.geneticCode });
  };

  const analyze = (sequence, { geneticCode = 'standard', timeoutMs: reqTimeout } = {}) => {
    if (closed) {
      return Promise.reject(Object.assign(new Error('Serviço em encerramento.'), { status: 503, code: 'SHUTDOWN' }));
    }
    if (queue.length >= maxQueue) {
      return Promise.reject(Object.assign(new Error('Fila de análise temporariamente cheia. Tente novamente em instantes.'), { status: 503, code: 'OVERLOADED' }));
    }
    return new Promise((resolve, reject) => {
      queue.push({
        id: ++nextId,
        sequence,
        geneticCode,
        timeoutMs: Number.isFinite(reqTimeout) && reqTimeout > 0 ? reqTimeout : timeoutMs,
        timer: null,
        timedOut: false,
        resolve,
        reject
      });
      pump();
    });
  };

  const shutdown = async () => {
    closed = true;
    if (activeJob) {
      clearActiveTimer(activeJob);
      activeJob.reject(Object.assign(new Error('Serviço em encerramento.'), { status: 503, code: 'SHUTDOWN' }));
      activeJob = null;
    }
    while (queue.length) {
      const q = queue.shift();
      q.reject(Object.assign(new Error('Serviço em encerramento.'), { status: 503, code: 'SHUTDOWN' }));
    }
    if (worker) {
      const w = worker;
      worker = null;
      try { await w.terminate(); } catch { /* noop */ }
    }
  };

  const stats = () => ({ active: activeJob ? 1 : 0, queued: queue.length, maxQueue, closed });

  return { analyze, shutdown, stats };
}
