/**
 * src/server/cluster.js
 * Entrypoint multi-processo portável (Docker / VPS / Render / Fly.io):
 * - Se WEB_CONCURRENCY <= 1: inicia diretamente um único servidor sem overhead de cluster.
 * - Se WEB_CONCURRENCY > 1: sobe N workers com respawn protegido por backoff e graceful shutdown coordenado.
 */

import cluster from 'node:cluster';
import { env } from './env.js';
import { startServer } from '../../server.js';

const workersCount = env.webConcurrency;

if (workersCount <= 1 || !cluster.isPrimary) {
  startServer(env);
} else {
  let shuttingDown = false;
  const respawnDelayMs = 1_500;
  if (env.isProd && !env.hasExplicitSessionSecret) {
    console.error('[cluster] SESSION_SECRET obrigatorio em producao com WEB_CONCURRENCY > 1.');
    process.exit(1);
  }
  const workerEnv = { ...process.env, SESSION_SECRET: env.sessionSecret };
  console.log(`[cluster] Primary ${process.pid} iniciando ${workersCount} workers (env=${env.nodeEnv}, port=${env.port})`);

  for (let i = 0; i < workersCount; i++) {
    cluster.fork(workerEnv);
  }

  cluster.on('exit', (worker, code, signal) => {
    if (shuttingDown) return;
    console.warn(`[cluster] Worker ${worker.process.pid} encerrou (code=${code}, signal=${signal}). Reiniciando em ${respawnDelayMs}ms...`);
    setTimeout(() => {
      if (!shuttingDown) cluster.fork(workerEnv);
    }, respawnDelayMs);
  });

  const stopAll = (sig) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[cluster] Recebido ${sig}, encerrando workers graciosamente...`);
    for (const id of Object.keys(cluster.workers || {})) {
      cluster.workers[id]?.process.kill(sig);
    }
    const force = setTimeout(() => process.exit(0), env.shutdownTimeoutMs + 1_000);
    force.unref?.();
  };

  process.once('SIGTERM', () => stopAll('SIGTERM'));
  process.once('SIGINT', () => stopAll('SIGINT'));
}
