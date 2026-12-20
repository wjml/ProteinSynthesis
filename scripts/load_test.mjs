/**
 * scripts/load_test.mjs
 * Teste de carga concorrente zero-dependência para ProteinSynthesis 3.0.
 * Valida latências (p50/p95/p99), throughput (req/s) e isolamento do Worker Thread
 * sob múltiplas requisições simultâneas em /, /healthz, /api/v1/analyze e /api/v1/telemetry.
 *
 * Uso:
 *   npm run load:test -- --self-test --concurrency=20 --requests=10
 *   npm run load:test -- --url=http://127.0.0.1:8080 --concurrency=16 --requests=10
 */

import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { loadEnvConfig } from '../src/server/env.js';
import { startServer } from '../server.js';

const __filename = fileURLToPath(import.meta.url);

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

export async function runLoadTest({
  baseUrl,
  concurrency = 16,
  requestsPerWorker = 10,
  timeoutMs = 5000
} = {}) {
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  if (!cleanBase) throw new Error('baseUrl obrigatório para runLoadTest.');

  const latencies = [];
  let okCount = 0;
  let rateLimitedCount = 0;
  let clientErrorCount = 0;
  let serverErrorCount = 0;
  let networkErrorCount = 0;

  const scenarios = [
    () => ({ url: `${cleanBase}/healthz`, init: { method: 'GET' } }),
    () => ({ url: `${cleanBase}/`, init: { method: 'GET' } }),
    () => ({
      url: `${cleanBase}/api/v1/analyze`,
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sequence: 'TACGTAGACCTTGAACCCGGGATTTACGTAGACCTTGAACCCGGGATT' })
      }
    }),
    (workerId, iter) => ({
      url: `${cleanBase}/api/v1/telemetry`,
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          events: [{
            type: 'lab_view',
            sessionId: `load_${workerId}`,
            mode: 'workbench',
            target: iter % 2 === 0 ? 'molecular' : 'crispr',
            classCode: 'LOADTEST'
          }]
        })
      }
    })
  ];

  const startedAt = performance.now();

  const worker = async (workerId) => {
    for (let i = 0; i < requestsPerWorker; i++) {
      const scenario = scenarios[(workerId + i) % scenarios.length](workerId, i);
      const t0 = performance.now();
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(scenario.url, { ...scenario.init, signal: ctrl.signal });
        await res.arrayBuffer();
        const dt = performance.now() - t0;
        latencies.push(dt);
        if (res.status >= 200 && res.status < 300) okCount += 1;
        else if (res.status === 429) rateLimitedCount += 1;
        else if (res.status >= 400 && res.status < 500) clientErrorCount += 1;
        else serverErrorCount += 1;
      } catch {
        latencies.push(performance.now() - t0);
        networkErrorCount += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  };

  await Promise.all(Array.from({ length: concurrency }, (_, idx) => worker(idx)));

  const durationMs = Math.max(1, performance.now() - startedAt);
  const totalRequests = concurrency * requestsPerWorker;
  latencies.sort((a, b) => a - b);

  return {
    totalRequests,
    concurrency,
    requestsPerWorker,
    okCount,
    rateLimitedCount,
    clientErrorCount,
    serverErrorCount,
    networkErrorCount,
    durationMs: Number(durationMs.toFixed(1)),
    rps: Number(((totalRequests * 1000) / durationMs).toFixed(1)),
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    p99Ms: percentile(latencies, 99),
    maxMs: Number((latencies[latencies.length - 1] || 0).toFixed(2))
  };
}

async function main() {
  const args = process.argv.slice(2);
  const getArg = (name, fallback) => {
    const hit = args.find((a) => a.startsWith(`--${name}=`));
    return hit ? hit.slice(name.length + 3) : fallback;
  };
  const selfTest = args.includes('--self-test') || !args.some((a) => a.startsWith('--url='));
  const concurrency = Math.max(1, Number.parseInt(getArg('concurrency', '16'), 10) || 16);
  const requestsPerWorker = Math.max(1, Number.parseInt(getArg('requests', '10'), 10) || 10);

  let srv = null;
  let baseUrl = getArg('url', '');

  try {
    if (selfTest) {
      const cfg = loadEnvConfig({
        NODE_ENV: 'production',
        SERVE_DIST: 'true',
        TELEMETRY_DRIVER: 'memory',
        PORT: '0',
        HOST: '127.0.0.1',
        RATE_GLOBAL_MAX: '50000',
        RATE_ANALYZE_MAX: '5000',
        RATE_TELEMETRY_MAX: '5000'
      });
      srv = startServer(cfg, { attachSignals: false });
      await new Promise((resolve) => srv.server.once('listening', resolve));
      baseUrl = `http://127.0.0.1:${srv.server.address().port}`;
    }

    const report = await runLoadTest({ baseUrl, concurrency, requestsPerWorker });
    console.log(
      `[load:test] ${report.totalRequests} reqs (${report.concurrency}x${report.requestsPerWorker}) em ${report.durationMs}ms | ` +
      `RPS: ${report.rps} | OK: ${report.okCount} | 429: ${report.rateLimitedCount} | 5xx: ${report.serverErrorCount} | ` +
      `err: ${report.networkErrorCount} | p50: ${report.p50Ms}ms | p95: ${report.p95Ms}ms | p99: ${report.p99Ms}ms`
    );
    if (report.serverErrorCount > 0 || report.networkErrorCount > 0) {
      process.exitCode = 1;
    }
  } finally {
    if (srv) {
      await new Promise((resolve) => srv.server.close(resolve));
      await srv.cleanup();
    }
  }
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isEntrypoint) {
  main().catch((err) => {
    console.error('[load:test FAIL]', err?.message || err);
    process.exit(1);
  });
}
