/**
 * src/telemetry/store.js
 * Armazenamento plugável de telemetria first-party LGPD (node:sqlite WAL nativo,
 * PostgreSQL via DATABASE_URL opcional ou memória em testes), com hash diário anônimo
 * (zero IP bruto salvo), validação estrita, agregação de KPIs/funil e export CSV seguro.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export const ALLOWED_EVENT_TYPES = new Set([
  'session_start',
  'session_heartbeat',
  'mode_view',
  'lab_view',
  'layer_change',
  'studio_open',
  'atlas_chapter',
  'eval_tab',
  'quiz_answer',
  'case_complete',
  'export_action',
  'error_runtime'
]);

const ALLOWED_MODES = new Set(['workbench', 'atlas', 'evaluation', 'classic', '']);
const ALLOWED_LAYERS = new Set(['basic', 'intermediate', 'advanced', '']);

export function sanitizeClassCode(raw = '') {
  return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
}

export function classifyDevice(ua = '') {
  const s = String(ua || '').toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(s)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(s)) return 'mobile';
  return 'desktop';
}

export function utcDayFromMs(ms = Date.now()) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function computeDailyVisitorHash(secret, { ip = '', userAgent = '', day = utcDayFromMs() } = {}) {
  const material = `${day}|${String(ip || '').trim()}|${String(userAgent || '').trim().slice(0, 200)}`;
  return crypto.createHmac('sha256', String(secret || 'ephemeral')).update(material).digest('hex').slice(0, 24);
}

function sanitizeSlug(raw = '', maxLen = 64) {
  return String(raw || '').trim().replace(/[^A-Za-z0-9_.:/-]/g, '').slice(0, maxLen);
}

function sanitizeMeta(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return '{}';
  const clean = {};
  let keys = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (keys >= 8) break;
    const ck = sanitizeSlug(k, 24);
    if (!ck) continue;
    if (typeof v === 'number' && Number.isFinite(v)) clean[ck] = v;
    else if (typeof v === 'boolean') clean[ck] = v;
    else if (typeof v === 'string') clean[ck] = v.replace(/[\r\n\t]/g, ' ').slice(0, 80);
    keys += 1;
  }
  const str = JSON.stringify(clean);
  return str.length <= 256 ? str : '{}';
}

export function sanitizeTelemetryEvents(rawEvents, { cfg, ip = '', userAgent = '', nowMs = Date.now() } = {}) {
  if (!Array.isArray(rawEvents) || rawEvents.length === 0) return [];
  const maxBatch = cfg?.telemetryMaxBatch || 25;
  const day = utcDayFromMs(nowMs);
  const visitorHash = computeDailyVisitorHash(cfg?.sessionSecret, { ip, userAgent, day });
  const device = classifyDevice(userAgent);
  const out = [];

  for (const raw of rawEvents.slice(0, maxBatch)) {
    if (!raw || typeof raw !== 'object') continue;
    const eventType = String(raw.type || raw.eventType || '').trim();
    if (!ALLOWED_EVENT_TYPES.has(eventType)) continue;
    const modeRaw = String(raw.mode || '').trim().toLowerCase();
    const layerRaw = String(raw.layer || '').trim().toLowerCase();
    const durNum = Number(raw.durationMs);
    const durationMs = Number.isFinite(durNum) ? Math.max(0, Math.min(3_600_000, Math.round(durNum))) : 0;

    out.push({
      ts: nowMs,
      day,
      visitorHash,
      sessionId: sanitizeSlug(raw.sessionId || raw.sid || '', 40) || visitorHash.slice(0, 12),
      eventType,
      mode: ALLOWED_MODES.has(modeRaw) ? modeRaw : '',
      target: sanitizeSlug(raw.target || '', 64),
      layer: ALLOWED_LAYERS.has(layerRaw) ? layerRaw : '',
      classCode: sanitizeClassCode(raw.classCode || raw.turma || ''),
      durationMs,
      device,
      meta: sanitizeMeta(raw.meta)
    });
  }
  return out;
}

export function csvSafeCell(val) {
  let s = String(val ?? '').replace(/\r\n|\r|\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function formatTelemetryCsv(rows = []) {
  const header = ['timestamp_iso', 'day', 'visitor_hash', 'session_id', 'event_type', 'mode', 'target', 'layer', 'class_code', 'duration_ms', 'device', 'meta']
    .map(csvSafeCell)
    .join(',');
  const lines = [header];
  for (const r of rows) {
    lines.push([
      new Date(r.ts).toISOString(),
      r.day,
      r.visitorHash,
      r.sessionId,
      r.eventType,
      r.mode,
      r.target,
      r.layer,
      r.classCode,
      r.durationMs,
      r.device,
      r.meta
    ].map(csvSafeCell).join(','));
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

function aggregateRows(rows, { days, classCode, driver }) {
  const visitors = new Set();
  const sessions = new Set();
  const classes = new Set();
  const dailyMap = new Map();
  const modeMap = new Map();
  const labMap = new Map();
  const studioMap = new Map();
  const atlasMap = new Map();
  const layerMap = new Map();
  const deviceMap = new Map();
  const classMap = new Map();

  const funnelLanded = new Set();
  const funnelWorkbench = new Set();
  const funnelStudio = new Set();
  const funnelAtlas = new Set();
  const funnelEval = new Set();
  const funnelExport = new Set();

  let totalActiveMs = 0;
  let runtimeErrors = 0;

  const incMap = (m, k, delta = 1) => {
    if (!k) return;
    m.set(k, (m.get(k) || 0) + delta);
  };

  for (const r of rows) {
    visitors.add(r.visitorHash);
    sessions.add(r.sessionId);
    if (r.classCode) classes.add(r.classCode);
    totalActiveMs += r.durationMs || 0;
    if (r.eventType === 'error_runtime') runtimeErrors += 1;

    let d = dailyMap.get(r.day);
    if (!d) {
      d = { day: r.day, visitors: new Set(), sessions: new Set(), events: 0, activeMs: 0 };
      dailyMap.set(r.day, d);
    }
    d.visitors.add(r.visitorHash);
    d.sessions.add(r.sessionId);
    d.events += 1;
    d.activeMs += r.durationMs || 0;

    if (r.mode) {
      let m = modeMap.get(r.mode);
      if (!m) { m = { key: r.mode, count: 0, activeMs: 0 }; modeMap.set(r.mode, m); }
      m.count += 1;
      m.activeMs += r.durationMs || 0;
    }
    if (r.eventType === 'lab_view' && r.target) incMap(labMap, r.target);
    if (r.eventType === 'studio_open' && r.target) incMap(studioMap, r.target);
    if (r.eventType === 'atlas_chapter' && r.target) incMap(atlasMap, r.target);
    if (r.layer) incMap(layerMap, r.layer);
    if (r.device) incMap(deviceMap, r.device);

    if (r.classCode) {
      let c = classMap.get(r.classCode);
      if (!c) { c = { key: r.classCode, visitors: new Set(), sessions: new Set(), events: 0 }; classMap.set(r.classCode, c); }
      c.visitors.add(r.visitorHash);
      c.sessions.add(r.sessionId);
      c.events += 1;
    }

    funnelLanded.add(r.sessionId);
    if (r.mode === 'workbench' || r.eventType === 'lab_view') funnelWorkbench.add(r.sessionId);
    if (r.eventType === 'studio_open') funnelStudio.add(r.sessionId);
    if (r.mode === 'atlas' || r.eventType === 'atlas_chapter') funnelAtlas.add(r.sessionId);
    if (r.mode === 'evaluation' || r.eventType === 'eval_tab' || r.eventType === 'quiz_answer') funnelEval.add(r.sessionId);
    if (r.eventType === 'export_action') funnelExport.add(r.sessionId);
  }

  const sortCountMap = (m, limit = 15) => [...m.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);

  const dailySeries = [...dailyMap.values()]
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((d) => ({
      day: d.day,
      visitors: d.visitors.size,
      sessions: d.sessions.size,
      events: d.events,
      activeSec: Math.round(d.activeMs / 1000)
    }));

  const byMode = [...modeMap.values()]
    .sort((a, b) => b.count - a.count)
    .map((m) => ({ key: m.key, count: m.count, activeSec: Math.round(m.activeMs / 1000) }));

  const byClassCode = [...classMap.values()]
    .map((c) => ({ key: c.key, visitors: c.visitors.size, sessions: c.sessions.size, events: c.events }))
    .sort((a, b) => b.events - a.events)
    .slice(0, 20);

  return {
    driver,
    periodDays: days,
    classCode: classCode || '',
    kpis: {
      totalEvents: rows.length,
      uniqueVisitors: visitors.size,
      totalSessions: sessions.size,
      avgActiveSec: sessions.size > 0 ? Math.round((totalActiveMs / 1000) / sessions.size) : 0,
      activeClasses: classes.size,
      runtimeErrors
    },
    dailySeries,
    byMode,
    byLab: sortCountMap(labMap, 12),
    byStudio: sortCountMap(studioMap, 10),
    byAtlasChapter: sortCountMap(atlasMap, 12),
    byLayer: sortCountMap(layerMap, 5),
    byDevice: sortCountMap(deviceMap, 5),
    byClassCode,
    funnel: {
      landed: funnelLanded.size,
      engagedWorkbench: funnelWorkbench.size,
      openedStudio: funnelStudio.size,
      visitedAtlas: funnelAtlas.size,
      triedEval: funnelEval.size,
      completedExport: funnelExport.size
    }
  };
}

function createMemoryDriver(cfg) {
  const MAX_ROWS = 25_000;
  const rows = [];
  const revocations = new Map();
  const retentionMs = (cfg?.telemetryRetentionDays || 180) * 86_400_000;

  return {
    driver: 'memory',
    async insertEvents(batch) {
      for (const r of batch) {
        if (rows.length >= MAX_ROWS) rows.shift();
        rows.push(r);
      }
      return batch.length;
    },
    async getSummary({ days = 30, classCode = '' } = {}) {
      const safeDays = Math.max(1, Math.min(365, Number(days) || 30));
      const cleanClass = sanitizeClassCode(classCode);
      const cutoff = Date.now() - safeDays * 86_400_000;
      const filtered = rows.filter((r) => r.ts >= cutoff && (!cleanClass || r.classCode === cleanClass));
      return aggregateRows(filtered, { days: safeDays, classCode: cleanClass, driver: 'memory' });
    },
    async exportRows({ days = 30, classCode = '', limit = 5000 } = {}) {
      const safeDays = Math.max(1, Math.min(365, Number(days) || 30));
      const cleanClass = sanitizeClassCode(classCode);
      const safeLimit = Math.max(1, Math.min(20_000, Number(limit) || 5000));
      const cutoff = Date.now() - safeDays * 86_400_000;
      return rows
        .filter((r) => r.ts >= cutoff && (!cleanClass || r.classCode === cleanClass))
        .slice(-safeLimit)
        .reverse();
    },
    async pruneOld(nowMs = Date.now()) {
      const cutoff = nowMs - retentionMs;
      let removed = 0;
      while (rows.length && rows[0].ts < cutoff) {
        rows.shift();
        removed += 1;
      }
      return removed;
    },
    async recordRevocation({ key, kind, valueMs = Date.now(), expiresAt = 0 } = {}) {
      if (!key || !kind) return false;
      revocations.set(String(key), { key: String(key), kind: String(kind), valueMs: Number(valueMs) || 0, expiresAt: Number(expiresAt) || 0 });
      return true;
    },
    async listActiveRevocations(nowMs = Date.now()) {
      const out = [];
      for (const [k, v] of revocations.entries()) {
        if (v.expiresAt > 0 && v.expiresAt <= nowMs) {
          revocations.delete(k);
        } else {
          out.push(v);
        }
      }
      return out;
    },
    async pruneRevocations(nowMs = Date.now()) {
      let removed = 0;
      for (const [k, v] of revocations.entries()) {
        if (v.expiresAt > 0 && v.expiresAt <= nowMs) {
          revocations.delete(k);
          removed += 1;
        }
      }
      return removed;
    },
    async ping() {
      return { ok: true, driver: 'memory' };
    },
    async close() {}
  };
}

function createSqliteDriver(cfg) {
  const rawPath = String(cfg?.sqlitePath || 'data/telemetry.db');
  const dbPath = path.isAbsolute(rawPath) ? rawPath : path.resolve(process.cwd(), rawPath);
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS telemetry_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER NOT NULL,
      day TEXT NOT NULL,
      visitor_hash TEXT NOT NULL,
      session_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      mode TEXT NOT NULL,
      target TEXT NOT NULL,
      layer TEXT NOT NULL,
      class_code TEXT NOT NULL,
      duration_ms INTEGER NOT NULL,
      device TEXT NOT NULL,
      meta TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tel_day_class ON telemetry_events(day, class_code);
    CREATE INDEX IF NOT EXISTS idx_tel_type_day ON telemetry_events(event_type, day);
    CREATE INDEX IF NOT EXISTS idx_tel_visitor_day ON telemetry_events(visitor_hash, day);
    CREATE TABLE IF NOT EXISTS auth_revocations (
      key TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      value_ms INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
  `);

  const insertStmt = db.prepare(`
    INSERT INTO telemetry_events (
      ts, day, visitor_hash, session_id, event_type, mode, target, layer, class_code, duration_ms, device, meta
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const upsertRevStmt = db.prepare(`
    INSERT INTO auth_revocations (key, kind, value_ms, expires_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET kind = excluded.kind, value_ms = excluded.value_ms, expires_at = excluded.expires_at
  `);
  const retentionMs = (cfg?.telemetryRetentionDays || 180) * 86_400_000;

  const mapDbRow = (r) => ({
    ts: Number(r.ts),
    day: r.day,
    visitorHash: r.visitor_hash,
    sessionId: r.session_id,
    eventType: r.event_type,
    mode: r.mode,
    target: r.target,
    layer: r.layer,
    classCode: r.class_code,
    durationMs: Number(r.duration_ms),
    device: r.device,
    meta: r.meta
  });

  let closed = false;

  return {
    driver: 'sqlite',
    dbPath,
    async insertEvents(batch) {
      if (closed || !batch.length) return 0;
      db.exec('BEGIN');
      try {
        for (const r of batch) {
          insertStmt.run(
            r.ts, r.day, r.visitorHash, r.sessionId, r.eventType,
            r.mode, r.target, r.layer, r.classCode, r.durationMs, r.device, r.meta
          );
        }
        db.exec('COMMIT');
        return batch.length;
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch { /* ignore */ }
        throw err;
      }
    },
    async getSummary({ days = 30, classCode = '' } = {}) {
      if (closed) return aggregateRows([], { days: 30, classCode: '', driver: 'sqlite' });
      const safeDays = Math.max(1, Math.min(365, Number(days) || 30));
      const cleanClass = sanitizeClassCode(classCode);
      const cutoff = Date.now() - safeDays * 86_400_000;
      const stmt = cleanClass
        ? db.prepare('SELECT ts, day, visitor_hash, session_id, event_type, mode, target, layer, class_code, duration_ms, device, meta FROM telemetry_events WHERE ts >= ? AND class_code = ?')
        : db.prepare('SELECT ts, day, visitor_hash, session_id, event_type, mode, target, layer, class_code, duration_ms, device, meta FROM telemetry_events WHERE ts >= ?');
      const rawRows = cleanClass ? stmt.all(cutoff, cleanClass) : stmt.all(cutoff);
      return aggregateRows(rawRows.map(mapDbRow), { days: safeDays, classCode: cleanClass, driver: 'sqlite' });
    },
    async exportRows({ days = 30, classCode = '', limit = 5000 } = {}) {
      if (closed) return [];
      const safeDays = Math.max(1, Math.min(365, Number(days) || 30));
      const cleanClass = sanitizeClassCode(classCode);
      const safeLimit = Math.max(1, Math.min(20_000, Number(limit) || 5000));
      const cutoff = Date.now() - safeDays * 86_400_000;
      const stmt = cleanClass
        ? db.prepare('SELECT ts, day, visitor_hash, session_id, event_type, mode, target, layer, class_code, duration_ms, device, meta FROM telemetry_events WHERE ts >= ? AND class_code = ? ORDER BY ts DESC LIMIT ?')
        : db.prepare('SELECT ts, day, visitor_hash, session_id, event_type, mode, target, layer, class_code, duration_ms, device, meta FROM telemetry_events WHERE ts >= ? ORDER BY ts DESC LIMIT ?');
      const rawRows = cleanClass ? stmt.all(cutoff, cleanClass, safeLimit) : stmt.all(cutoff, safeLimit);
      return rawRows.map(mapDbRow);
    },
    async pruneOld(nowMs = Date.now()) {
      if (closed) return 0;
      const cutoff = nowMs - retentionMs;
      const res = db.prepare('DELETE FROM telemetry_events WHERE ts < ?').run(cutoff);
      return Number(res?.changes || 0);
    },
    async recordRevocation({ key, kind, valueMs = Date.now(), expiresAt = 0 } = {}) {
      if (closed || !key || !kind) return false;
      upsertRevStmt.run(String(key), String(kind), Number(valueMs) || 0, Number(expiresAt) || 0);
      return true;
    },
    async listActiveRevocations(nowMs = Date.now()) {
      if (closed) return [];
      const raw = db.prepare('SELECT key, kind, value_ms, expires_at FROM auth_revocations WHERE expires_at = 0 OR expires_at > ?').all(nowMs);
      return raw.map((r) => ({ key: r.key, kind: r.kind, valueMs: Number(r.value_ms), expiresAt: Number(r.expires_at) }));
    },
    async pruneRevocations(nowMs = Date.now()) {
      if (closed) return 0;
      const res = db.prepare('DELETE FROM auth_revocations WHERE expires_at > 0 AND expires_at <= ?').run(nowMs);
      return Number(res?.changes || 0);
    },
    async ping() {
      if (closed) return { ok: false, driver: 'sqlite' };
      db.prepare('SELECT 1 AS ok').get();
      return { ok: true, driver: 'sqlite' };
    },
    async close() {
      if (closed) return;
      closed = true;
      db.close();
    }
  };
}

export function normalizePostgresConnectionString(rawUrl = '', cfg = {}) {
  const str = String(rawUrl || '').trim();
  if (!str) return '';
  if (!cfg?.postgresSsl || cfg?.postgresSslRejectUnauthorized) return str;
  try {
    const u = new URL(str);
    if (u.searchParams.has('sslmode')) {
      u.searchParams.delete('sslmode');
      return u.toString();
    }
    return str;
  } catch {
    return str;
  }
}

function createPostgresDriver(cfg) {
  let pool = null;
  let fallback = null;
  let ready = false;
  let initPromise = null;
  const retentionMs = (cfg?.telemetryRetentionDays || 180) * 86_400_000;

  const ensureReady = async () => {
    if (ready) return;
    if (!initPromise) {
      initPromise = (async () => {
        let tmpPool = null;
        try {
          const pgMod = await import('pg');
          const PoolCtor = pgMod.Pool || pgMod.default?.Pool;
          if (!PoolCtor || !cfg.databaseUrl) throw new Error('Pool pg indisponível');
          tmpPool = new PoolCtor({
            connectionString: normalizePostgresConnectionString(cfg.databaseUrl, cfg),
            max: cfg.postgresPoolMax || 5,
            idleTimeoutMillis: 30_000,
            connectionTimeoutMillis: 8_000,
            statement_timeout: 5_000,
            query_timeout: 6_000,
            ...(cfg.postgresSsl ? { ssl: { rejectUnauthorized: Boolean(cfg.postgresSslRejectUnauthorized) } } : {})
          });
          // Evita crash em desconexões ociosas de bancos serverless (ex.: Neon scale-to-zero)
          tmpPool.on('error', (err) => {
            console.warn('[telemetry/pg] Erro em conexão ociosa do pool:', err?.message || err);
          });
          await tmpPool.query(`
            CREATE TABLE IF NOT EXISTS telemetry_events (
              id BIGSERIAL PRIMARY KEY,
              ts BIGINT NOT NULL,
              day TEXT NOT NULL,
              visitor_hash TEXT NOT NULL,
              session_id TEXT NOT NULL,
              event_type TEXT NOT NULL,
              mode TEXT NOT NULL,
              target TEXT NOT NULL,
              layer TEXT NOT NULL,
              class_code TEXT NOT NULL,
              duration_ms INTEGER NOT NULL,
              device TEXT NOT NULL,
              meta TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_tel_day_class ON telemetry_events(day, class_code);
            CREATE INDEX IF NOT EXISTS idx_tel_type_day ON telemetry_events(event_type, day);
            CREATE TABLE IF NOT EXISTS auth_revocations (
              key TEXT PRIMARY KEY,
              kind TEXT NOT NULL,
              value_ms BIGINT NOT NULL,
              expires_at BIGINT NOT NULL
            );
          `);
          pool = tmpPool;
          ready = true;
        } catch (err) {
          const code = err?.code || err?.message || 'erro de conexão';
          console.warn(`[telemetry] Falha ao conectar ao PostgreSQL (${code}); usando fallback memory.`);
          await tmpPool?.end?.().catch(() => {});
          fallback = createMemoryDriver(cfg);
          ready = true;
        }
      })();
    }
    await initPromise;
  };

  const mapRow = (r) => ({
    ts: Number(r.ts),
    day: r.day,
    visitorHash: r.visitor_hash,
    sessionId: r.session_id,
    eventType: r.event_type,
    mode: r.mode,
    target: r.target,
    layer: r.layer,
    classCode: r.class_code,
    durationMs: Number(r.duration_ms),
    device: r.device,
    meta: r.meta
  });

  return {
    driver: 'postgres',
    async insertEvents(batch) {
      await ensureReady();
      if (fallback) return fallback.insertEvents(batch);
      if (!batch.length) return 0;
      const placeholders = [];
      const params = [];
      let idx = 1;
      for (const r of batch) {
        placeholders.push(`($${idx++},$${idx++},$${idx++},$${idx++},$${idx++},$${idx++},$${idx++},$${idx++},$${idx++},$${idx++},$${idx++},$${idx++})`);
        params.push(r.ts, r.day, r.visitorHash, r.sessionId, r.eventType, r.mode, r.target, r.layer, r.classCode, r.durationMs, r.device, r.meta);
      }
      await pool.query(
        `INSERT INTO telemetry_events (ts, day, visitor_hash, session_id, event_type, mode, target, layer, class_code, duration_ms, device, meta) VALUES ${placeholders.join(',')}`,
        params
      );
      return batch.length;
    },
    async getSummary({ days = 30, classCode = '' } = {}) {
      await ensureReady();
      if (fallback) return fallback.getSummary({ days, classCode });
      const safeDays = Math.max(1, Math.min(365, Number(days) || 30));
      const cleanClass = sanitizeClassCode(classCode);
      const cutoff = Date.now() - safeDays * 86_400_000;
      const res = cleanClass
        ? await pool.query('SELECT ts, day, visitor_hash, session_id, event_type, mode, target, layer, class_code, duration_ms, device, meta FROM telemetry_events WHERE ts >= $1 AND class_code = $2', [cutoff, cleanClass])
        : await pool.query('SELECT ts, day, visitor_hash, session_id, event_type, mode, target, layer, class_code, duration_ms, device, meta FROM telemetry_events WHERE ts >= $1', [cutoff]);
      return aggregateRows(res.rows.map(mapRow), { days: safeDays, classCode: cleanClass, driver: 'postgres' });
    },
    async exportRows({ days = 30, classCode = '', limit = 5000 } = {}) {
      await ensureReady();
      if (fallback) return fallback.exportRows({ days, classCode, limit });
      const safeDays = Math.max(1, Math.min(365, Number(days) || 30));
      const cleanClass = sanitizeClassCode(classCode);
      const safeLimit = Math.max(1, Math.min(20_000, Number(limit) || 5000));
      const cutoff = Date.now() - safeDays * 86_400_000;
      const res = cleanClass
        ? await pool.query('SELECT ts, day, visitor_hash, session_id, event_type, mode, target, layer, class_code, duration_ms, device, meta FROM telemetry_events WHERE ts >= $1 AND class_code = $2 ORDER BY ts DESC LIMIT $3', [cutoff, cleanClass, safeLimit])
        : await pool.query('SELECT ts, day, visitor_hash, session_id, event_type, mode, target, layer, class_code, duration_ms, device, meta FROM telemetry_events WHERE ts >= $1 ORDER BY ts DESC LIMIT $2', [cutoff, safeLimit]);
      return res.rows.map(mapRow);
    },
    async pruneOld(nowMs = Date.now()) {
      await ensureReady();
      if (fallback) return fallback.pruneOld(nowMs);
      const res = await pool.query('DELETE FROM telemetry_events WHERE ts < $1', [nowMs - retentionMs]);
      return Number(res?.rowCount || 0);
    },
    async recordRevocation({ key, kind, valueMs = Date.now(), expiresAt = 0 } = {}) {
      await ensureReady();
      if (fallback) return fallback.recordRevocation({ key, kind, valueMs, expiresAt });
      if (!key || !kind) return false;
      await pool.query(
        'INSERT INTO auth_revocations (key, kind, value_ms, expires_at) VALUES ($1,$2,$3,$4) ON CONFLICT (key) DO UPDATE SET kind = EXCLUDED.kind, value_ms = EXCLUDED.value_ms, expires_at = EXCLUDED.expires_at',
        [String(key), String(kind), Number(valueMs) || 0, Number(expiresAt) || 0]
      );
      return true;
    },
    async listActiveRevocations(nowMs = Date.now()) {
      await ensureReady();
      if (fallback) return fallback.listActiveRevocations(nowMs);
      const res = await pool.query('SELECT key, kind, value_ms, expires_at FROM auth_revocations WHERE expires_at = 0 OR expires_at > $1', [nowMs]);
      return res.rows.map((r) => ({ key: r.key, kind: r.kind, valueMs: Number(r.value_ms), expiresAt: Number(r.expires_at) }));
    },
    async pruneRevocations(nowMs = Date.now()) {
      await ensureReady();
      if (fallback) return fallback.pruneRevocations(nowMs);
      const res = await pool.query('DELETE FROM auth_revocations WHERE expires_at > 0 AND expires_at <= $1', [nowMs]);
      return Number(res?.rowCount || 0);
    },
    async ping() {
      await ensureReady();
      if (fallback) return { ok: false, driver: 'memory-fallback' };
      await pool.query('SELECT 1');
      return { ok: true, driver: 'postgres' };
    },
    async close() {
      if (pool) await pool.end().catch(() => {});
      if (fallback) await fallback.close();
    }
  };
}

export function createTelemetryStore(cfg) {
  const driver = cfg?.telemetryDriver || 'memory';
  const store = driver === 'sqlite'
    ? createSqliteDriver(cfg)
    : (driver === 'postgres' ? createPostgresDriver(cfg) : createMemoryDriver(cfg));
  const pruneIntervalMs = 6 * 3_600_000;
  let timer = null;
  if (!cfg?.isTest) {
    timer = setInterval(() => {
      store.pruneOld?.().catch(() => {});
      store.pruneRevocations?.().catch(() => {});
    }, pruneIntervalMs);
    timer.unref?.();
  }
  const origClose = store.close?.bind(store);
  store.close = async () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (origClose) await origClose();
  };
  return store;
}
