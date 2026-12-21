/**
 * scripts/deploy_check.mjs
 * Preflight de produção para ProteinSynthesis 3.0 (Render / Docker / Neon / Supabase).
 * Nunca imprime valores de segredos (SESSION_SECRET, ADMIN_PASSWORD_HASH, DATABASE_URL).
 *
 * Uso:
 *   npm run deploy:check
 *   npm run deploy:check -- --strict --test-db
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env, getRedactedEnvSummary } from '../src/server/env.js';
import { createTelemetryStore } from '../src/telemetry/store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

async function main() {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const testDb = args.includes('--test-db');

  const errors = [];
  const warnings = [];

  for (const rel of ['Dockerfile', 'render.yaml', '.env.example', 'docs/DEPLOY.md']) {
    if (!fs.existsSync(path.join(ROOT, rel))) {
      errors.push(`Arquivo de deploy ausente: ${rel}`);
    }
  }

  // Verifica driver pg instalado
  try {
    const pgMod = await import('pg');
    if (!pgMod.Pool && !pgMod.default?.Pool) errors.push('Pacote "pg" não exporta Pool.');
  } catch {
    errors.push('Pacote "pg" não instalado. Execute "npm install pg".');
  }

  // Verifica dist/build-manifest.json sincronizado com sw.js
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const swVer = (swSrc.match(/protein-synthesis-beta-(v\d+)/) || [])[1] || 'unknown';
  const manifestPath = path.join(ROOT, 'dist', 'build-manifest.json');
  if (!fs.existsSync(manifestPath)) {
    warnings.push('dist/build-manifest.json não encontrado. Execute "npm run build" antes do deploy.');
  } else {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (manifest.version !== swVer) {
      warnings.push(`dist/ está em ${manifest.version}, mas sw.js está em ${swVer}. Execute "npm run build".`);
    }
  }

  // Checagens de variáveis sensíveis (sem expor valores)
  if (!env.hasExplicitSessionSecret) {
    warnings.push('SESSION_SECRET não definido no ambiente local (no Render será gerado automaticamente via render.yaml).');
  }
  if (!env.adminPasswordHash) {
    warnings.push('ADMIN_PASSWORD_HASH não definido no ambiente local (gere com "npm run admin:hash" e cole no Render).');
  }
  if (!env.databaseUrl) {
    warnings.push('DATABASE_URL não definido no ambiente local (cole a URI do Neon/Supabase no Render para persistência).');
  }

  if (testDb && env.databaseUrl) {
    const store = createTelemetryStore({ ...env, telemetryDriver: 'postgres' });
    try {
      const res = await store.ping();
      if (!res.ok) errors.push('Falha ao conectar ao PostgreSQL via DATABASE_URL.');
      else console.log('[deploy:check] PostgreSQL SELECT 1 OK.');
    } catch (err) {
      errors.push(`Erro ao testar PostgreSQL: ${err?.message || err}`);
    } finally {
      await store.close();
    }
  }

  const summary = getRedactedEnvSummary(env);
  console.log(`[deploy:check] Versão SW: ${swVer} | driver: ${summary.telemetryDriver} | pgSSL: ${summary.postgresSsl} | poolMax: ${summary.postgresPoolMax}`);
  for (const w of warnings) console.log(`[deploy:check WARN] ${w}`);
  for (const e of errors) console.error(`[deploy:check FAIL] ${e}`);

  if (errors.length > 0 || (strict && warnings.length > 0)) {
    process.exit(1);
  }
  console.log('[deploy:check OK] Projeto pronto para deploy em produção.');
  process.exit(0);
}

main().catch((err) => {
  console.error('[deploy:check FAIL]', err?.message || err);
  process.exit(1);
});
