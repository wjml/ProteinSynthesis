/**
 * src/server/env.js
 * Configuração centralizada, tipada e validada de variáveis de ambiente (.env + process.env)
 * para o servidor, build de produção, proteção estrutural, admin e telemetria.
 * Zero dependências externas (Node.js 24 nativo).
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

export function parseDotEnv(content = '') {
  const out = {};
  const lines = String(content || '').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
      (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
    ) {
      const quote = val[0];
      val = val.slice(1, -1);
      if (quote === '"') {
        val = val.replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\"/g, '"');
      }
    } else {
      const hashIdx = val.indexOf(' #');
      if (hashIdx >= 0) val = val.slice(0, hashIdx).trim();
    }
    out[key] = val;
  }
  return out;
}

export function loadDotEnvFile(filePath = path.join(PROJECT_ROOT, '.env'), targetEnv = process.env) {
  if (!filePath || !fs.existsSync(filePath)) return {};
  try {
    const parsed = parseDotEnv(fs.readFileSync(filePath, 'utf8'));
    for (const [k, v] of Object.entries(parsed)) {
      if (targetEnv[k] === undefined) targetEnv[k] = v;
    }
    return parsed;
  } catch {
    return {};
  }
}

const parseIntClamped = (raw, fallback, min, max) => {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const n = Number.parseInt(String(raw), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
};

const parseBool = (raw, fallback = false) => {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const s = String(raw).trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(s)) return true;
  if (['0', 'false', 'no', 'off'].includes(s)) return false;
  return fallback;
};

const parseCsvSet = (raw, { lowercase = true } = {}) => {
  const out = new Set();
  if (!raw) return out;
  for (const part of String(raw).split(',')) {
    const clean = part.trim();
    if (clean) out.add(lowercase ? clean.toLowerCase() : clean);
  }
  return out;
};

const parseTrustProxy = (raw) => {
  if (raw === undefined || raw === null || raw === '') return false;
  const s = String(raw).trim().toLowerCase();
  if (s === 'false' || s === '0' || s === 'off') return false;
  if (s === 'true' || s === 'on') return true;
  if (/^\d+$/.test(s)) return Number.parseInt(s, 10);
  return String(raw).trim();
};

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

export function loadEnvConfig(rawEnv = process.env) {
  const nodeEnvRaw = String(rawEnv.NODE_ENV || 'development').trim().toLowerCase();
  const nodeEnv = ['production', 'test', 'development'].includes(nodeEnvRaw) ? nodeEnvRaw : 'development';
  const isProd = nodeEnv === 'production';
  const isTest = nodeEnv === 'test';
  const maxCpus = Math.max(1, Math.min(8, os.cpus()?.length || 1));

  const databaseUrl = String(rawEnv.DATABASE_URL || '').trim();
  const autoPgSsl = /(?:sslmode=require|neon\.tech|supabase\.co|supabase\.com|render\.com)/i.test(databaseUrl);
  const driverRaw = String(rawEnv.TELEMETRY_DRIVER || '').trim().toLowerCase();
  const telemetryDriver = ['sqlite', 'postgres', 'memory'].includes(driverRaw)
    ? driverRaw
    : (databaseUrl ? 'postgres' : (isTest ? 'memory' : 'sqlite'));

  const keepAliveTimeoutMs = parseIntClamped(rawEnv.KEEP_ALIVE_TIMEOUT_MS, 120_000, 5_000, 180_000);
  const headersTimeoutMs = parseIntClamped(
    rawEnv.HEADERS_TIMEOUT_MS,
    keepAliveTimeoutMs + 1_000,
    keepAliveTimeoutMs + 500,
    185_000
  );

  const obfRaw = String(rawEnv.OBFUSCATE_LEVEL || 'standard').trim().toLowerCase();
  const buildObfuscateLevel = ['none', 'standard', 'strong'].includes(obfRaw) ? obfRaw : 'standard';

  const cfg = {
    nodeEnv,
    isProd,
    isTest,
    port: parseIntClamped(rawEnv.PORT, 8080, 0, 65535),
    host: String(rawEnv.HOST || '0.0.0.0').trim() || '0.0.0.0',
    trustProxy: parseTrustProxy(rawEnv.TRUST_PROXY),
    trustCfHeaders: parseBool(rawEnv.TRUST_CF_HEADERS, false),
    canonicalOrigin: String(rawEnv.CANONICAL_ORIGIN || '').trim(),
    webConcurrency: parseIntClamped(rawEnv.WEB_CONCURRENCY, 1, 1, maxCpus),
    keepAliveTimeoutMs,
    headersTimeoutMs,
    requestTimeoutMs: parseIntClamped(rawEnv.REQUEST_TIMEOUT_MS, 30_000, 5_000, 120_000),
    shutdownTimeoutMs: parseIntClamped(rawEnv.SHUTDOWN_TIMEOUT_MS, 10_000, 1_000, 60_000),

    allowedOrigins: parseCsvSet(rawEnv.ALLOWED_ORIGINS, { lowercase: true }),
    embedAllowedOrigins: parseCsvSet(rawEnv.EMBED_ALLOWED_ORIGINS, { lowercase: true }),
    allowedHosts: parseCsvSet(rawEnv.ALLOWED_HOSTS, { lowercase: true }),
    enableHsts: parseBool(rawEnv.ENABLE_HSTS, isProd),
    requireBootCookie: parseBool(rawEnv.REQUIRE_BOOT_COOKIE, isProd),
    strictPostOrigin: parseBool(rawEnv.STRICT_POST_ORIGIN, isProd),
    serveDist: parseBool(rawEnv.SERVE_DIST, isProd),
    buildObfuscateLevel,
    buildDomainLock: parseCsvSet(rawEnv.BUILD_DOMAIN_LOCK, { lowercase: true }),
    buildWatermarkId: String(rawEnv.BUILD_WATERMARK_ID || 'ProteinSynthesis-3.0').trim().slice(0, 64),
    jsonBodyLimit: String(rawEnv.JSON_BODY_LIMIT || '256kb').trim(),
    compressMaxBufferBytes: parseIntClamped(rawEnv.COMPRESS_MAX_BUFFER_BYTES, 2 * 1024 * 1024, 65_536, 16 * 1024 * 1024),

    rateWindowMs: parseIntClamped(rawEnv.RATE_WINDOW_MS, 60_000, 5_000, 3_600_000),
    rateGlobalMax: parseIntClamped(rawEnv.RATE_GLOBAL_MAX, 600, 30, 50_000),
    rateAnalyzeMax: parseIntClamped(rawEnv.RATE_ANALYZE_MAX, 90, 5, 5_000),
    rateSessionMax: parseIntClamped(rawEnv.RATE_SESSION_MAX, 180, 5, 2_000),
    rateContentMax: parseIntClamped(rawEnv.RATE_CONTENT_MAX, 120, 10, 5_000),
    rateFragmentMax: parseIntClamped(rawEnv.RATE_FRAGMENT_MAX, 600, 30, 10_000),
    rateTelemetryMax: parseIntClamped(rawEnv.RATE_TELEMETRY_MAX, 120, 10, 5_000),
    rateBundleMax: parseIntClamped(rawEnv.RATE_BUNDLE_MAX, 600, 20, 5_000),
    rateAdminLoginMax: parseIntClamped(rawEnv.RATE_ADMIN_LOGIN_MAX, 5, 1, 100),

    analyzeTimeoutMs: parseIntClamped(rawEnv.ANALYZE_TIMEOUT_MS, 1_500, 200, 15_000),
    analyzeMaxSeqLen: parseIntClamped(rawEnv.ANALYZE_MAX_SEQ_LEN, 15_000, 300, 100_000),
    analyzeMaxQueue: parseIntClamped(rawEnv.ANALYZE_MAX_QUEUE, 32, 1, 256),

    // Slots centralizados para proteção estrutural, admin e telemetria (v133–v135)
    sessionSecret: String(rawEnv.SESSION_SECRET || '').trim() || EPHEMERAL_SECRET,
    hasExplicitSessionSecret: Boolean(String(rawEnv.SESSION_SECRET || '').trim()),
    sessionTokenTtlSec: parseIntClamped(rawEnv.SESSION_TOKEN_TTL_SEC, 1_800, 60, 86_400),
    sessionBindIp: parseBool(rawEnv.SESSION_BIND_IP, true),
    adminPasswordHash: String(rawEnv.ADMIN_PASSWORD_HASH || '').trim(),
    adminSessionTtlSec: parseIntClamped(rawEnv.ADMIN_SESSION_TTL_SEC, 28_800, 300, 604_800),
    adminLockoutMs: parseIntClamped(rawEnv.ADMIN_LOCKOUT_MS, 900_000, 10_000, 86_400_000),
    offlineTokenTtlDays: parseIntClamped(rawEnv.OFFLINE_TOKEN_TTL_DAYS, 30, 1, 365),
    telemetryEnabled: parseBool(rawEnv.TELEMETRY_ENABLED, true),
    telemetryDriver,
    telemetryRetentionDays: parseIntClamped(rawEnv.TELEMETRY_RETENTION_DAYS, 180, 7, 3650),
    telemetryMaxBatch: parseIntClamped(rawEnv.TELEMETRY_MAX_BATCH, 25, 1, 100),
    sqlitePath: String(rawEnv.SQLITE_PATH || 'data/telemetry.db').trim() || 'data/telemetry.db',
    databaseUrl,
    postgresSsl: parseBool(rawEnv.POSTGRES_SSL, autoPgSsl),
    postgresSslRejectUnauthorized: parseBool(rawEnv.POSTGRES_SSL_REJECT_UNAUTHORIZED, false),
    postgresPoolMax: parseIntClamped(rawEnv.POSTGRES_POOL_MAX, 5, 1, 20),
    posthogApiKey: String(rawEnv.POSTHOG_API_KEY || '').trim(),
    posthogHost: String(rawEnv.POSTHOG_HOST || 'https://us.i.posthog.com').trim(),
    umamiApiUrl: String(rawEnv.UMAMI_API_URL || '').trim(),
    umamiWebsiteId: String(rawEnv.UMAMI_WEBSITE_ID || '').trim()
  };

  return Object.freeze(cfg);
}

export function getRedactedEnvSummary(cfg = env) {
  return {
    nodeEnv: cfg.nodeEnv,
    port: cfg.port,
    host: cfg.host,
    webConcurrency: cfg.webConcurrency,
    trustProxy: Boolean(cfg.trustProxy),
    trustCfHeaders: Boolean(cfg.trustCfHeaders),
    serveDist: cfg.serveDist,
    buildObfuscateLevel: cfg.buildObfuscateLevel,
    hasBuildDomainLock: cfg.buildDomainLock.size > 0,
    enableHsts: cfg.enableHsts,
    requireBootCookie: cfg.requireBootCookie,
    strictPostOrigin: cfg.strictPostOrigin,
    allowedHostsCount: cfg.allowedHosts.size,
    allowedOriginsCount: cfg.allowedOrigins.size,
    analyzeTimeoutMs: cfg.analyzeTimeoutMs,
    rateAnalyzeMax: cfg.rateAnalyzeMax,
    rateGlobalMax: cfg.rateGlobalMax,
    rateBundleMax: cfg.rateBundleMax,
    telemetryEnabled: cfg.telemetryEnabled,
    telemetryDriver: cfg.telemetryDriver,
    telemetryRetentionDays: cfg.telemetryRetentionDays,
    hasDatabaseUrl: Boolean(cfg.databaseUrl),
    postgresSsl: cfg.postgresSsl,
    postgresPoolMax: cfg.postgresPoolMax,
    hasAdminAuth: Boolean(cfg.adminPasswordHash),
    sessionTokenTtlSec: cfg.sessionTokenTtlSec,
    offlineTokenTtlDays: cfg.offlineTokenTtlDays,
    hasPosthog: Boolean(cfg.posthogApiKey),
    hasUmami: Boolean(cfg.umamiApiUrl && cfg.umamiWebsiteId)
  };
}

// Carrega .env da raiz automaticamente sem sobrescrever variáveis reais do ambiente
loadDotEnvFile();
export const env = loadEnvConfig(process.env);
