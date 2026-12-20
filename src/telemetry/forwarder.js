/**
 * src/telemetry/forwarder.js
 * Encaminhador server-side opcional e não-bloqueante para PostHog e/ou Umami,
 * mantendo o navegador 100% em CSP 'self' e imune a bloqueadores de anúncios.
 */

function postJsonWithTimeout(fetchImpl, url, body, timeoutMs = 3000) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  timer?.unref?.();
  return Promise.resolve()
    .then(() => fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'ProteinSynthesis-TelemetryForwarder/3.0'
      },
      body: JSON.stringify(body),
      ...(ctrl ? { signal: ctrl.signal } : {})
    }))
    .catch(() => null)
    .finally(() => { if (timer) clearTimeout(timer); });
}

export function createTelemetryForwarder(cfg, { fetchImpl = globalThis.fetch } = {}) {
  const posthogKey = String(cfg?.posthogApiKey || '').trim();
  const posthogHost = String(cfg?.posthogHost || 'https://us.i.posthog.com').trim().replace(/\/+$/, '');
  const umamiUrl = String(cfg?.umamiApiUrl || '').trim().replace(/\/+$/, '');
  const umamiSiteId = String(cfg?.umamiWebsiteId || '').trim();

  const hasPosthog = Boolean(posthogKey);
  const hasUmami = Boolean(umamiUrl && umamiSiteId);

  const forward = (rows = []) => {
    if ((!hasPosthog && !hasUmami) || !Array.isArray(rows) || rows.length === 0 || typeof fetchImpl !== 'function') {
      return Promise.resolve();
    }
    const jobs = [];
    if (hasPosthog) {
      jobs.push(postJsonWithTimeout(fetchImpl, `${posthogHost}/batch/`, {
        api_key: posthogKey,
        batch: rows.map((r) => ({
          event: r.eventType,
          distinct_id: r.visitorHash,
          timestamp: new Date(r.ts).toISOString(),
          properties: {
            mode: r.mode,
            target: r.target,
            layer: r.layer,
            class_code: r.classCode,
            duration_ms: r.durationMs,
            device: r.device
          }
        }))
      }));
    }
    if (hasUmami) {
      for (const r of rows) {
        jobs.push(postJsonWithTimeout(fetchImpl, `${umamiUrl}/api/send`, {
          type: 'event',
          payload: {
            website: umamiSiteId,
            name: r.eventType,
            url: `/${r.mode || 'workbench'}/${r.target || ''}`,
            data: {
              layer: r.layer,
              classCode: r.classCode,
              durationMs: r.durationMs,
              device: r.device
            }
          }
        }));
      }
    }
    return Promise.allSettled(jobs);
  };

  return { hasPosthog, hasUmami, forward };
}
