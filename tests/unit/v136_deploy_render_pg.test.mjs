import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { loadEnvConfig } from '../../src/server/env.js';
import { normalizePostgresConnectionString } from '../../src/telemetry/store.js';
import { startServer } from '../../server.js';

const ROOT = process.cwd();

function getWithHost(port, reqPath, hostHeader) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: reqPath,
      method: 'GET',
      headers: { Host: hostHeader }
    }, (res) => {
      res.resume();
      res.on('end', () => resolve({ status: res.statusCode }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('v136 — pg instalado, auto-SSL para Neon/Supabase e pool configurável via env.js', async () => {
  const pgMod = await import('pg');
  assert.equal(typeof (pgMod.Pool || pgMod.default?.Pool), 'function', 'Pacote pg deve exportar Pool');

  const neonCfg = loadEnvConfig({ DATABASE_URL: 'postgres://u:p@ep-abc.us-east-2.aws.neon.tech/db?sslmode=require' });
  assert.equal(neonCfg.telemetryDriver, 'postgres');
  assert.equal(neonCfg.postgresSsl, true);
  assert.equal(neonCfg.postgresPoolMax, 5);

  const supaCfg = loadEnvConfig({ DATABASE_URL: 'postgresql://u:p@aws-0-sa-east-1.pooler.supabase.com:6543/postgres', POSTGRES_POOL_MAX: '8' });
  assert.equal(supaCfg.postgresSsl, true);
  assert.equal(supaCfg.postgresPoolMax, 8);

  const normRelaxed = normalizePostgresConnectionString(
    'postgresql://u:p@aws-2-us-east-1.pooler.supabase.com:5432/postgres?sslmode=require',
    { postgresSsl: true, postgresSslRejectUnauthorized: false }
  );
  assert.ok(!normRelaxed.includes('sslmode='), 'Deve remover sslmode quando rejectUnauthorized=false');
  assert.ok(normRelaxed.includes('aws-2-us-east-1.pooler.supabase.com:5432/postgres'));

  const normStrict = normalizePostgresConnectionString(
    'postgresql://u:p@aws-2-us-east-1.pooler.supabase.com:5432/postgres?sslmode=require',
    { postgresSsl: true, postgresSslRejectUnauthorized: true }
  );
  assert.ok(normStrict.includes('sslmode=require'), 'Deve preservar sslmode quando rejectUnauthorized=true');
});

test('v136 — ALLOWED_HOSTS bloqueia host estranho (421) mas isenta /healthz e /readyz para Render/Docker', async () => {
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    PORT: '0',
    HOST: '127.0.0.1',
    ALLOWED_HOSTS: 'meudominio.com.br,proteinsynthesis.onrender.com'
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((resolve) => srv.server.once('listening', resolve));
  const { port } = srv.server.address();

  try {
    assert.equal((await getWithHost(port, '/healthz', '127.0.0.1')).status, 200);
    assert.equal((await getWithHost(port, '/readyz', '10.0.0.42')).status, 200);
    assert.equal((await getWithHost(port, '/', 'invasor.example')).status, 421);
    assert.equal((await getWithHost(port, '/', 'meudominio.com.br')).status, 200);
  } finally {
    await new Promise((resolve) => srv.server.close(resolve));
    await srv.cleanup();
  }
});

test('v136 — Blueprint render.yaml, Dockerfile ARGs, CI Node 24, deploy_check.mjs e docs/DEPLOY.md', () => {
  const renderYaml = fs.readFileSync(path.join(ROOT, 'render.yaml'), 'utf8');
  assert.match(renderYaml, /runtime:\s*docker/);
  assert.match(renderYaml, /healthCheckPath:\s*\/healthz/);
  assert.match(renderYaml, /key:\s*TRUST_PROXY/);
  assert.match(renderYaml, /key:\s*SERVE_DIST/);
  assert.match(renderYaml, /key:\s*DATABASE_URL/);
  assert.match(renderYaml, /key:\s*ADMIN_PASSWORD_HASH/);
  assert.match(renderYaml, /generateValue:\s*true/);

  const dockerfile = fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8');
  assert.match(dockerfile, /ARG OBFUSCATE_LEVEL/);
  assert.match(dockerfile, /ARG BUILD_DOMAIN_LOCK/);

  const ciYml = fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  assert.match(ciYml, /node-version:\s*24/);
  assert.match(ciYml, /npm run build/);

  assert.equal(fs.existsSync(path.join(ROOT, 'scripts/deploy_check.mjs')), true);
  assert.equal(fs.existsSync(path.join(ROOT, 'docs/DEPLOY.md')), true);
});
