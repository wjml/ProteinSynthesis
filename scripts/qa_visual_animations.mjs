#!/usr/bin/env node
/**
 * scripts/qa_visual_animations.mjs
 * Pipeline automatizado de QA Visual Quadro a Quadro (2D SVG + 3D WebGL)
 * em 3 camadas por modulo a partir de UMA UNICA passada de captura (30 quadros):
 *   - 2x2 (4 quadros, 1920x1080): close-ups de ultra alta definicao
 *   - 3x3 (9 quadros, 1920x1170): visao geral de marcos da timeline
 *   - 5x6 (30 quadros, 2000x1560): auditoria completa de fluidez, continuidade e zero flicker
 *
 * Uso:
 *   node scripts/qa_visual_animations.mjs [--suite all|studios|labs|atlas|2d|3d] [--grids all|2x2|3x3|5x6] [--format auto|png|webp|jpeg] [--no-prune] [--from N] [--to N] [--out dir] [--url http://...]
 */
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { detectSwVersion, pruneEvidence } from './lib/context_utils.mjs';

const ROOT = process.cwd();
const TOTAL_MODULES = 20;

function parseArgs(argv) {
  const opts = { suite: 'all', grids: 'all', format: 'auto', noPrune: false, out: '', url: '', from: 1, to: 99 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--suite' && argv[i + 1]) opts.suite = argv[++i];
    else if (a === '--grids' && argv[i + 1]) opts.grids = argv[++i];
    else if (a === '--format' && argv[i + 1]) opts.format = argv[++i];
    else if (a === '--no-prune') opts.noPrune = true;
    else if (a === '--out' && argv[i + 1]) opts.out = argv[++i];
    else if (a === '--url' && argv[i + 1]) opts.url = argv[++i];
    else if (a === '--from' && argv[i + 1]) opts.from = Math.max(1, Number(argv[++i]) || 1);
    else if (a === '--to' && argv[i + 1]) opts.to = Math.max(1, Number(argv[++i]) || 99);
  }
  const ver = detectSwVersion(ROOT);
  if (!opts.out) opts.out = path.join('docs', 'logs', 'evidence', ver);
  const gridList = opts.grids === 'all' ? ['2x2', '3x3', '5x6'] : opts.grids.split(',').map((s) => s.trim()).filter(Boolean);
  return { ...opts, gridList, version: ver };
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
    srv.on('error', reject);
  });
}

async function waitForServer(url, timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const res = await fetch(`${url}/healthz`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Servidor nao respondeu em ${url}/healthz dentro de ${timeoutMs}ms`);
}

async function startTempServer() {
  const port = await getFreePort();
  const url = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['server.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), NODE_ENV: 'test' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  await waitForServer(url);
  return { url, stop: () => { try { child.kill(); } catch {} } };
}

function sampleIndices(total, target) {
  if (total <= target) return Array.from({ length: total }, (_, i) => i);
  const out = [];
  for (let i = 0; i < target; i++) {
    out.push(Math.round((i * (total - 1)) / (target - 1)));
  }
  return out;
}

/**
 * Compositor Canvas2D in-memory suportando 2x2 (1920x1080), 3x3 (1920x1170) e 5x6 (2000x1560).
 */
async function composeContactSheet(compPage, frames, { cols, rows, title, expectMotion = true, format = 'png' }) {
  const b64Frames = frames.map((f) => ({
    b64: f.buffer.toString('base64'),
    mime: f.mime || 'image/jpeg',
    label: f.label
  }));
  const mime = format === 'webp' ? 'image/webp' : format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const quality = format === 'png' ? undefined : 0.88;
  const res = await compPage.evaluate(async ({ items, cols, rows, title, expectMotion, mime, quality }) => {
    const isDense = cols === 5;
    const tileW = isDense ? 386 : (cols === 3 ? 620 : 940);
    const tileH = isDense ? 224 : (cols === 3 ? 356 : 496);
    const headH = isDense ? 20 : 26;
    const pad = isDense ? 8 : 12;
    const topBanner = 32;
    const totalW = pad + cols * (tileW + pad);
    const totalH = topBanner + pad + rows * (tileH + headH + pad);

    const canvas = document.createElement('canvas');
    canvas.width = totalW;
    canvas.height = totalH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, totalW, totalH);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, totalW, topBanner);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(title, 12, 21);

    const sampleW = 192;
    const sampleH = 120;
    const sCanvas = document.createElement('canvas');
    sCanvas.width = sampleW;
    sCanvas.height = sampleH;
    const sCtx = sCanvas.getContext('2d', { willReadFrequently: true });

    let prevData = null;
    const metrics = [];

    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      const img = new Image();
      img.src = `data:${it.mime};base64,${it.b64}`;
      await img.decode();

      sCtx.clearRect(0, 0, sampleW, sampleH);
      sCtx.drawImage(img, 0, 0, sampleW, sampleH);
      const data = sCtx.getImageData(0, 0, sampleW, sampleH).data;
      const totalPx = sampleW * sampleH;
      const bgR = data[(2 * sampleW + 2) * 4];
      const bgG = data[(2 * sampleW + 2) * 4 + 1];
      const bgB = data[(2 * sampleW + 2) * 4 + 2];
      let nonBlank = 0;
      let changed = 0;
      for (let p = 0; p < totalPx; p++) {
        const o = p * 4;
        const drBg = Math.abs(data[o] - bgR) + Math.abs(data[o + 1] - bgG) + Math.abs(data[o + 2] - bgB);
        if (drBg > 24) nonBlank++;
        if (prevData) {
          const dr = Math.abs(data[o] - prevData[o]) + Math.abs(data[o + 1] - prevData[o + 1]) + Math.abs(data[o + 2] - prevData[o + 2]);
          if (dr > 18) changed++;
        }
      }
      const nonBlankPct = Number(((nonBlank / totalPx) * 100).toFixed(2));
      const diffPct = prevData ? Number(((changed / totalPx) * 100).toFixed(2)) : null;
      prevData = new Uint8ClampedArray(data);

      const frozen = Boolean(expectMotion && diffPct !== null && diffPct < 0.04);
      metrics.push({ idx: idx + 1, label: it.label, nonBlankPct, diffPct, frozen });

      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const x = pad + c * (tileW + pad);
      const y = topBanner + pad + r * (tileH + headH + pad);

      ctx.fillStyle = frozen ? '#7f1d1d' : '#1e293b';
      ctx.fillRect(x, y, tileW, headH);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = isDense ? '600 10px ui-monospace, Consolas, monospace' : '600 12px ui-monospace, Consolas, monospace';
      const diffStr = diffPct === null ? 'base' : `Δ${diffPct.toFixed(1)}%`;
      const warnTag = frozen ? '!' : '';
      const numStr = String(idx + 1).padStart(2, '0');
      const maxLbl = isDense ? 24 : 36;
      ctx.fillText(`#${numStr} ${String(it.label).slice(0, maxLbl)} | ${diffStr}${warnTag}`, x + 6, y + (isDense ? 14 : 17));

      ctx.fillStyle = '#0b1120';
      ctx.fillRect(x, y + headH, tileW, tileH);
      const scale = Math.min(tileW / img.naturalWidth, tileH / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, x + (tileW - dw) / 2, y + headH + (tileH - dh) / 2, dw, dh);

      ctx.strokeStyle = frozen ? '#ef4444' : '#334155';
      ctx.lineWidth = isDense ? 1 : 1.5;
      ctx.strokeRect(x, y, tileW, headH + tileH);
    }

    const dataUrl = quality === undefined ? canvas.toDataURL(mime) : canvas.toDataURL(mime, quality);
    return { b64: dataUrl.split(',')[1], metrics };
  }, { items: b64Frames, cols, rows, title, expectMotion, mime, quality });

  const ext = format === 'jpeg' ? 'jpg' : format;
  return { buffer: Buffer.from(res.b64, 'base64'), ext, metrics: res.metrics };
}

async function waitRaf(page, n = 2) {
  await page.evaluate((count) => new Promise((resolve) => {
    let i = 0;
    const step = () => (++i >= count ? resolve() : requestAnimationFrame(step));
    requestAnimationFrame(step);
  }), n);
}

async function waitFor3dReady(page, stageSelector, timeout = 12000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const ok = await page.evaluate((sel) => {
      const host = document.querySelector(sel);
      const c = host?.querySelector('canvas');
      return Boolean(host && !host.hidden && c && c.width > 80 && c.height > 80);
    }, stageSelector);
    if (ok) {
      await waitRaf(page, 3);
      return true;
    }
    await page.waitForTimeout(100);
  }
  return false;
}

async function inspectDomHealth(page, scopeSelector) {
  return page.evaluate((sel) => {
    const root = document.querySelector(sel) || document.body;
    let svgNaNCount = 0;
    for (const svg of root.querySelectorAll('svg')) {
      if (/\b(NaN|Infinity)\b/.test(svg.innerHTML || '')) svgNaNCount++;
    }
    let hudClipped = 0;
    let topBarOverlap = false;
    let pinHudOverlap = false;
    const host = root.matches?.('[id$="-stage-3d"], [id*="3d-stage"]') ? root : root.querySelector?.('[id$="-stage-3d"], [id*="3d-stage"]');
    if (host && !host.hidden && host.offsetParent !== null) {
      const hr = host.getBoundingClientRect();
      const hud = host.querySelector('.three-stage-hud');
      if (hud) {
        hudClipped = [...hud.querySelectorAll('button, select')]
          .filter((el) => !el.hidden && el.offsetParent !== null)
          .filter((el) => el.getBoundingClientRect().right > hr.right + 2).length;
      }
      const leg = host.querySelector('.three-legend-strip');
      const foc = host.querySelector('.three-focus-bar');
      const lr = leg && !leg.hidden ? leg.getBoundingClientRect() : null;
      const fr = foc && !foc.hidden ? foc.getBoundingClientRect() : null;
      topBarOverlap = Boolean(lr && fr && lr.right > fr.left + 1 && fr.right > lr.left + 1 && lr.bottom > fr.top + 1 && lr.top < fr.bottom - 1);
      const hdr = hud ? hud.getBoundingClientRect() : null;
      const pins = [...host.querySelectorAll('.three-pin-btn')].filter((b) => !b.hidden);
      pinHudOverlap = Boolean(hdr && pins.some((b) => b.getBoundingClientRect().bottom > hdr.top + 2));
    }
    return { svgNaNCount, hudClipped, topBarOverlap, pinHudOverlap };
  }, scopeSelector);
}

async function setRangeValue(page, selector, value) {
  await page.evaluate(({ sel, val }) => {
    const el = document.querySelector(sel);
    if (!el) return;
    el.value = String(val);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { sel: selector, val: value });
  await waitRaf(page, 2);
}

async function getRangeBounds(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return { min: 0, max: 100 };
    return { min: Number(el.min || 0), max: Number(el.max || 100) };
  }, selector);
}

async function setWorkbenchSeq(page, seq) {
  await page.evaluate((s) => {
    const inp = document.getElementById('wb-dna-input');
    if (!inp) return;
    inp.value = s;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }, seq);
  await waitRaf(page, 3);
}

async function closeDialogs(page) {
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await waitRaf(page, 2);
}

async function captureLocator(page, selector, cachedBox = null) {
  let box = cachedBox;
  if (!box) {
    const loc = page.locator(selector).first();
    await loc.scrollIntoViewIfNeeded().catch(() => {});
    box = await loc.boundingBox();
  }
  if (box && box.width > 10 && box.height > 10) {
    const vp = page.viewportSize() || { width: 1080, height: 720 };
    const clip = {
      x: Math.max(0, Math.floor(box.x)),
      y: Math.max(0, Math.floor(box.y)),
      width: Math.min(vp.width - Math.max(0, Math.floor(box.x)), Math.ceil(box.width)),
      height: Math.min(vp.height - Math.max(0, Math.floor(box.y)), Math.ceil(box.height))
    };
    if (clip.width > 10 && clip.height > 10) {
      return { buffer: await page.screenshot({ clip, type: 'jpeg', quality: 86, animations: 'allow' }), mime: 'image/jpeg', box };
    }
  }
  return { buffer: await page.locator(selector).first().screenshot({ type: 'jpeg', quality: 86, animations: 'allow' }), mime: 'image/jpeg', box: null };
}

function shouldRun(suite, tags, num, from, to) {
  if (num < from || num > to) return false;
  if (suite === 'all') return true;
  return tags.includes(suite);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const outDir = path.resolve(ROOT, opts.out);
  fs.mkdirSync(outDir, { recursive: true });

  let tempSrv = null;
  const baseUrl = opts.url || (tempSrv = await startTempServer()).url;
  const useSwiftShader = Boolean(process.env.CI) || process.argv.includes('--swiftshader');
  const glArgs = useSwiftShader
    ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']
    : ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'];
  const browser = await chromium.launch({
    headless: true,
    args: glArgs
  });

  const modules = [];
  const runtimeErrors = [];
  const httpErrors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1080, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const compPage = await context.newPage();
    await compPage.setContent('<!doctype html><html><body style="margin:0;background:#0f172a"></body></html>');

    page.on('pageerror', (e) => runtimeErrors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') runtimeErrors.push(`console: ${m.text()}`); });
    page.on('response', (res) => { if (res.status() >= 400 && !res.url().includes('favicon')) httpErrors.push(`${res.status()} ${res.url()}`); });

    await page.addInitScript(() => {
      try {
        localStorage.setItem('proteinSynthesis.onboardSeen.v1', '1');
        localStorage.setItem('proteinSynthesis.welcomeTourSeen', '1');
        localStorage.setItem('proteinSynthesis.seenModuleGuides', JSON.stringify([
          'molecular', 'dogma', 'mendel', 'crispr', 'popgen',
          'pedigree', 'karyotype', 'research', 'regulation', 'clinical'
        ]));
        localStorage.setItem('proteinSynthesis.viewMode3d', '2d');
        localStorage.setItem('proteinSynthesis.poeMode', 'off');
      } catch {}
    });

    await page.goto(`${baseUrl}/beta`, { waitUntil: 'networkidle' });
    await page.locator('#wb-ref-list .ref-item').first().click();
    await page.evaluate(() => document.querySelector('.layer-btn[data-layer-target="advanced"]')?.click());
    await waitRaf(page, 3);

    /**
     * A partir de um array de 30 quadros capturados, compoe em memoria todas as grades pedidas
     * (2x2, 3x3 e 5x6) sem nenhum render extra no browser!
     */
    const emitModule = async (id, allFrames, { title, expectMotion = true, scope = 'body', tags = [], keyIdx4 = null }) => {
      const health = await inspectDomHealth(page, scope);
      const gridSpecs = {
        '2x2': { cols: 2, rows: 2, count: 4 },
        '3x3': { cols: 3, rows: 3, count: 9 },
        '5x6': { cols: 5, rows: 6, count: 30 }
      };
      const files = {};
      let primaryMetrics = null;

      for (const gKey of opts.gridList) {
        const sp = gridSpecs[gKey];
        if (!sp) continue;
        const idxs = (gKey === '2x2' && Array.isArray(keyIdx4) && keyIdx4.length === 4)
          ? keyIdx4
          : sampleIndices(allFrames.length, sp.count);
        const sub = idxs.map((k) => allFrames[Math.min(allFrames.length - 1, Math.max(0, k))]);
        const fmt = opts.format === 'auto' ? (gKey === '2x2' ? 'png' : 'webp') : opts.format;
        const { buffer, ext, metrics } = await composeContactSheet(compPage, sub, {
          cols: sp.cols, rows: sp.rows, title: `${title} [${gKey}]`, expectMotion: gKey === '2x2' ? false : expectMotion, format: fmt
        });
        const fname = `${id}_${gKey}.${ext}`;
        fs.writeFileSync(path.join(outDir, fname), buffer);
        files[gKey] = fname;
        if (gKey === '5x6' || !primaryMetrics) primaryMetrics = metrics;
      }

      const diffs = (primaryMetrics || []).map((m) => m.diffPct).filter((d) => d !== null);
      const frozenFrames = (primaryMetrics || []).filter((m) => m.frozen).length;
      const blankFrames = (primaryMetrics || []).filter((m) => m.nonBlankPct < 0.3).length;
      const entry = {
        id, title, tags, files,
        capturedFrames: allFrames.length,
        minDiffPct: diffs.length ? Math.min(...diffs) : null,
        maxDiffPct: diffs.length ? Math.max(...diffs) : null,
        frozenFrames, blankFrames, health
      };
      modules.push(entry);
      const dStr = diffs.length ? `${entry.minDiffPct.toFixed(1)}-${entry.maxDiffPct.toFixed(1)}%` : 'n/a';
      console.log(`[qa:visual] ${id} (${allFrames.length}f -> ${Object.keys(files).join('/')}) | Δ=${dStr} | frozen=${frozenFrames} | blank=${blankFrames} | NaN=${health.svgNaNCount} | hudClip=${health.hudClipped}`);
    };

    const run = (num, tags) => shouldRun(opts.suite, tags, num, opts.from, opts.to);

    // ─── 01 & 02: REPLICACAO 2D & 3D (30 passos) ───────────────────────────
    if (run(1, ['studios', '2d'])) {
      await page.locator('#wb-replication-btn').click();
      await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      const b = await getRangeBounds(page, '#repl-scrubber');
      const frames = [];
      for (let i = 0; i < 30; i++) {
        const val = Math.round(b.min + ((b.max - b.min) * i) / 29);
        await setRangeValue(page, '#repl-scrubber', val);
        frames.push({ ...(await captureLocator(page, '#repl-stage')), label: `s${val}/${b.max}` });
      }
      await emitModule('01_replication_2d', frames, { title: '01 Replicacao 2D SVG', scope: '#replication-dialog', tags: ['studios', '2d'] });
      await closeDialogs(page);
    }

    if (run(2, ['studios', '3d'])) {
      await page.locator('#wb-replication-btn').click();
      await page.locator('#repl-view-3d-btn').click();
      await waitFor3dReady(page, '#repl-stage-3d');
      const b = await getRangeBounds(page, '#repl-scrubber');
      const frames = [];
      for (let i = 0; i < 30; i++) {
        const val = Math.round(b.min + ((b.max - b.min) * i) / 29);
        await setRangeValue(page, '#repl-scrubber', val);
        frames.push({ ...(await captureLocator(page, '#repl-stage-3d')), label: `s${val}/${b.max}` });
      }
      await emitModule('02_replication_3d', frames, { title: '02 Replicacao 3D WebGL', scope: '#repl-stage-3d', tags: ['studios', '3d'] });
      await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      await closeDialogs(page);
    }

    // ─── 03 & 04: TRANSCRICAO & SPLICING 2D & 3D (30 quadros) ──────────────
    if (run(3, ['studios', '2d'])) {
      await page.locator('#wb-transcription-btn').click();
      await page.locator('#transcription-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      const b = await getRangeBounds(page, '#tx-scrubber');
      const frames = [];
      for (let i = 0; i < 30; i++) {
        const val = Math.round(b.min + ((b.max - b.min) * i) / 29);
        await setRangeValue(page, '#tx-scrubber', val);
        frames.push({ ...(await captureLocator(page, '#tx-stage')), label: `s${val}/${b.max}` });
      }
      await emitModule('03_transcription_2d', frames, { title: '03 Transcricao & Splicing 2D SVG', scope: '#transcription-dialog', tags: ['studios', '2d'], expectMotion: false });
      await closeDialogs(page);
    }

    if (run(4, ['studios', '3d'])) {
      await page.locator('#wb-transcription-btn').click();
      await page.locator('#tx-view-3d-btn').click();
      await waitFor3dReady(page, '#tx-stage-3d');
      const b = await getRangeBounds(page, '#tx-scrubber');
      const frames = [];
      for (let i = 0; i < 30; i++) {
        const val = Math.round(b.min + ((b.max - b.min) * i) / 29);
        await setRangeValue(page, '#tx-scrubber', val);
        frames.push({ ...(await captureLocator(page, '#tx-stage-3d')), label: `s${val}/${b.max}` });
      }
      await emitModule('04_transcription_3d', frames, { title: '04 Transcricao & Splicing 3D WebGL', scope: '#tx-stage-3d', tags: ['studios', '3d'], expectMotion: false });
      await page.locator('#transcription-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      await closeDialogs(page);
    }

    // ─── 05 & 06: RIBOSSOMO / TRADUCAO 2D & 3D (30 quadros) ────────────────
    if (run(5, ['studios', '2d'])) {
      await page.locator('#wb-ribosome-btn').click();
      await page.locator('#ribosome-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      const b = await getRangeBounds(page, '#ribo-scrubber');
      const frames = [];
      for (let i = 0; i < 30; i++) {
        const val = Math.round(b.min + ((b.max - b.min) * i) / 29);
        await setRangeValue(page, '#ribo-scrubber', val);
        frames.push({ ...(await captureLocator(page, '#ribo-stage')), label: `c${val}/${b.max}` });
      }
      await emitModule('05_ribosome_2d', frames, { title: '05 Traducao / Ribossomo 2D SVG', scope: '#ribosome-dialog', tags: ['studios', '2d'], expectMotion: false });
      await closeDialogs(page);
    }

    if (run(6, ['studios', '3d'])) {
      await page.locator('#wb-ribosome-btn').click();
      await page.locator('#ribo-view-3d-btn').click();
      await waitFor3dReady(page, '#ribo-stage-3d');
      const b = await getRangeBounds(page, '#ribo-scrubber');
      const frames = [];
      for (let i = 0; i < 30; i++) {
        const val = Math.round(b.min + ((b.max - b.min) * i) / 29);
        await setRangeValue(page, '#ribo-scrubber', val);
        frames.push({ ...(await captureLocator(page, '#ribo-stage-3d')), label: `c${val}/${b.max}` });
      }
      await emitModule('06_ribosome_3d', frames, { title: '06 Traducao / Ribossomo 3D WebGL', scope: '#ribo-stage-3d', tags: ['studios', '3d'], expectMotion: false });
      await page.locator('#ribosome-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      await closeDialogs(page);
    }

    // ─── 07 & 08: ESTRUTURA PROTEICA 2D & 3D (30 estados 1a->4a + T/pH) ────
    if (run(7, ['studios', '2d'])) {
      await page.locator('#wb-protein-struct-btn').click();
      await page.locator('#protein-structure-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      const frames = [];
      await page.locator('[data-prot-level="1"]').click(); await waitRaf(page, 2);
      for (let i = 0; i < 4; i++) frames.push({ ...(await captureLocator(page, '#prot-struct-svg')), label: `1a #${i + 1}` });
      await page.locator('[data-prot-level="2"]').click(); await waitRaf(page, 2);
      for (let i = 0; i < 4; i++) frames.push({ ...(await captureLocator(page, '#prot-struct-svg')), label: `2a #${i + 1}` });
      await page.locator('[data-prot-level="3"]').click(); await waitRaf(page, 2);
      for (let i = 0; i < 12; i++) {
        const t = Math.round(37 + (i / 11) * 48);
        await setRangeValue(page, '#prot-temp-slider', t);
        frames.push({ ...(await captureLocator(page, '#prot-struct-svg')), label: `3a T=${t}C` });
      }
      await setRangeValue(page, '#prot-temp-slider', 37);
      for (const ph of [7.4, 5.5, 3.5, 2.0]) {
        await setRangeValue(page, '#prot-ph-slider', ph);
        frames.push({ ...(await captureLocator(page, '#prot-struct-svg')), label: `3a pH=${ph}` });
      }
      await setRangeValue(page, '#prot-ph-slider', 7.4);
      await page.locator('[data-prot-level="4"]').click(); await waitRaf(page, 2);
      await page.locator('#prot-hba-btn').click().catch(() => {}); await waitRaf(page, 2);
      for (let i = 0; i < 3; i++) frames.push({ ...(await captureLocator(page, '#prot-struct-svg')), label: '4a HbA' });
      await page.locator('#prot-hbs-btn').click().catch(() => {}); await waitRaf(page, 2);
      for (let i = 0; i < 3; i++) frames.push({ ...(await captureLocator(page, '#prot-struct-svg')), label: '4a HbS' });
      await emitModule('07_protein_2d', frames, { title: '07 Estrutura Proteica 2D SVG (1a-4a + T/pH)', scope: '#protein-structure-dialog', tags: ['studios', '2d'], expectMotion: false, keyIdx4: [0, 5, 19, 28] });
      await closeDialogs(page);
    }

    if (run(8, ['studios', '3d'])) {
      await page.locator('#wb-protein-struct-btn').click();
      await page.locator('#prot-view-3d-btn').click();
      await waitFor3dReady(page, '#prot-stage-3d');
      const frames = [];
      for (let i = 0; i < 12; i++) {
        const p = Math.round((i / 11) * 200);
        await setRangeValue(page, '#prot-scrubber', p);
        frames.push({ ...(await captureLocator(page, '#prot-stage-3d')), label: `morph p=${p}` });
      }
      await page.locator('[data-prot-level="3"]').click(); await waitRaf(page, 2);
      for (let i = 0; i < 12; i++) {
        const t = Math.round(37 + (i / 11) * 48);
        await setRangeValue(page, '#prot-temp-slider', t);
        frames.push({ ...(await captureLocator(page, '#prot-stage-3d')), label: `3a T=${t}C` });
      }
      await setRangeValue(page, '#prot-temp-slider', 37);
      await page.locator('#prot-preset-select').selectOption('insulin').catch(() => {}); await waitRaf(page, 3);
      for (let i = 0; i < 3; i++) frames.push({ ...(await captureLocator(page, '#prot-stage-3d')), label: '3a Insulina' });
      await page.locator('[data-prot-level="4"]').click();
      await page.locator('#prot-preset-select').selectOption('hemoglobin').catch(() => {});
      await page.locator('#prot-hbs-btn').click().catch(() => {}); await waitRaf(page, 3);
      for (let i = 0; i < 3; i++) frames.push({ ...(await captureLocator(page, '#prot-stage-3d')), label: '4a HbS' });
      await emitModule('08_protein_3d', frames, { title: '08 Estrutura Proteica 3D WebGL (1a-4a + Morph + Desnat)', scope: '#prot-stage-3d', tags: ['studios', '3d'], expectMotion: false, keyIdx4: [0, 6, 25, 29] });
      await page.locator('#protein-structure-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      await closeDialogs(page);
    }

    // ─── 09 & 10: DOGMA CENTRAL 2D & 3D (30 progressos 0..100%) ────────────
    if (run(9, ['studios', 'labs', '2d'])) {
      await page.locator('#beta-lab-switcher [data-lab="dogma"]').click();
      await page.locator('#lab-panel-dogma .ps-viewmode-seg [data-vm="2d"]').click().catch(() => {});
      await waitRaf(page, 2);
      const frames = [];
      for (let i = 0; i < 30; i++) {
        const p = Math.round((i / 29) * 100);
        await setRangeValue(page, '#dogma-scrubber', p);
        frames.push({ ...(await captureLocator(page, '#dogma-unified-svg')), label: `p=${p}%` });
      }
      await emitModule('09_dogma_2d', frames, { title: '09 Dogma Central 2D SVG (Atos 1-5)', scope: '#lab-panel-dogma', tags: ['studios', 'labs', '2d'] });
    }

    if (run(10, ['studios', 'labs', '3d'])) {
      await page.locator('#beta-lab-switcher [data-lab="dogma"]').click();
      await page.locator('#dogma-view-3d-btn').click();
      await waitFor3dReady(page, '#dogma-stage-3d');
      const frames = [];
      for (let i = 0; i < 30; i++) {
        const p = Math.round((i / 29) * 100);
        await setRangeValue(page, '#dogma-scrubber', p);
        frames.push({ ...(await captureLocator(page, '#dogma-stage-3d')), label: `p=${p}%` });
      }
      await emitModule('10_dogma_3d', frames, { title: '10 Dogma Central 3D WebGL (Atos 1-5)', scope: '#dogma-stage-3d', tags: ['studios', 'labs', '3d'] });
      await page.locator('#lab-panel-dogma .ps-viewmode-seg [data-vm="2d"]').click().catch(() => {});
    }

    // ─── 11: CARIOTIPO / MEIOSE 3D PLAY CONTINUO (30 frames) ───────────────
    if (run(11, ['labs', '3d'])) {
      await page.locator('#beta-lab-switcher [data-lab="karyotype"]').click();
      await page.locator('#karyo-meiosis-3d-btn').click();
      await waitFor3dReady(page, '#karyo-meiosis-stage-3d');
      const play = page.locator('#karyo-meiosis-stage-3d [id$="-anim-btn"]');
      if (await play.isVisible()) await play.click();
      const frames = [];
      for (let i = 0; i < 30; i++) {
        await page.waitForTimeout(140);
        frames.push({ ...(await captureLocator(page, '#karyo-meiosis-stage-3d')), label: `t+${(i + 1) * 140}ms` });
      }
      await emitModule('11_karyotype_3d', frames, { title: '11 Cariotipo / Meiose 3D Play 60fps', scope: '#karyo-meiosis-stage-3d', tags: ['labs', '3d'] });
    }

    // ─── 12: OPERON LAC 3D PLAY CONTINUO (30 frames) ───────────────────────
    if (run(12, ['labs', '3d'])) {
      await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
      await page.locator('#reg-mode-tabs [data-reg-tab="operon"]').click();
      await page.locator('#operon-view-3d-btn').click();
      await waitFor3dReady(page, '#operon-stage-3d');
      const play = page.locator('#operon-stage-3d [id$="-anim-btn"]');
      if (await play.isVisible()) await play.click();
      const frames = [];
      for (let i = 0; i < 30; i++) {
        await page.waitForTimeout(110);
        frames.push({ ...(await captureLocator(page, '#operon-stage-3d')), label: `t+${(i + 1) * 110}ms` });
      }
      await emitModule('12_operon_3d', frames, { title: '12 Operon lac ON 3D Play 60fps', scope: '#operon-stage-3d', tags: ['labs', '3d'] });
    }

    // ─── 13: EPIGENETICA / CROMATINA 3D PLAY CONTINUO (30 frames) ──────────
    if (run(13, ['labs', '3d'])) {
      await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
      await page.locator('#reg-mode-tabs [data-reg-tab="epigenetics"]').click();
      await page.locator('#epi-view-3d-btn').click();
      await waitFor3dReady(page, '#epi-stage-3d');
      const play = page.locator('#epi-stage-3d [id$="-anim-btn"]');
      if (await play.isVisible()) await play.click();
      const frames = [];
      for (let i = 0; i < 30; i++) {
        await page.waitForTimeout(110);
        frames.push({ ...(await captureLocator(page, '#epi-stage-3d')), label: `t+${(i + 1) * 110}ms` });
      }
      await emitModule('13_chromatin_3d', frames, { title: '13 Epigenetica / Cromatina 3D Play 60fps', scope: '#epi-stage-3d', tags: ['labs', '3d'] });
    }

    // ─── 14: REPARO DE DNA & PARPi 3D PLAY CONTINUO (30 frames) ────────────
    if (run(14, ['labs', '3d'])) {
      await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
      await page.locator('#reg-mode-tabs [data-reg-tab="repair"]').click();
      await page.locator('#repair-view-3d-btn').click();
      await waitFor3dReady(page, '#repair-stage-3d');
      const play = page.locator('#repair-stage-3d [id$="-anim-btn"]');
      if (await play.isVisible()) await play.click();
      const frames = [];
      for (let i = 0; i < 30; i++) {
        await page.waitForTimeout(110);
        frames.push({ ...(await captureLocator(page, '#repair-stage-3d')), label: `t+${(i + 1) * 110}ms` });
      }
      await emitModule('14_repair_3d', frames, { title: '14 Reparo de DNA & PARPi 3D Play 60fps', scope: '#repair-stage-3d', tags: ['labs', '3d'] });
    }

    // ─── 15: CRISPR Cas9 + Cas12a 3D PLAY CONTINUO (15 + 15 = 30 frames) ───
    if (run(15, ['labs', '3d'])) {
      await page.locator('#beta-lab-switcher [data-lab="crispr"]').click();
      await page.locator('#crispr-view-3d-btn').click();
      await waitFor3dReady(page, '#crispr-stage-3d');
      await page.locator('#crispr-nuclease').selectOption('cas9').catch(() => {});
      const play = page.locator('#crispr-stage-3d [id$="-anim-btn"]');
      if (await play.isVisible()) await play.click();
      const frames = [];
      for (let i = 0; i < 15; i++) {
        await page.waitForTimeout(110);
        frames.push({ ...(await captureLocator(page, '#crispr-stage-3d')), label: `Cas9 f${i + 1}` });
      }
      await page.locator('#crispr-nuclease').selectOption('cas12a').catch(() => {});
      await waitRaf(page, 3);
      for (let i = 0; i < 15; i++) {
        await page.waitForTimeout(110);
        frames.push({ ...(await captureLocator(page, '#crispr-stage-3d')), label: `Cas12a f${i + 1}` });
      }
      await emitModule('15_crispr_3d', frames, { title: '15 CRISPR SpCas9 + LbCas12a 3D Play 60fps', scope: '#crispr-stage-3d', tags: ['labs', '3d'], expectMotion: false, keyIdx4: [0, 10, 16, 28] });
    }

    // ─── 16: PLASMIDEO TOPOLOGIA + GOLDEN GATE 3D (20 + 10 = 30 frames) ────
    if (run(16, ['labs', '3d'])) {
      const frames = [];
      await page.locator('#beta-lab-switcher [data-lab="research"]').click();
      await page.locator('#research-mode-tabs [data-res-tab="pcr"]').click();
      await page.locator('#gel-topo-3d-btn').click();
      await waitFor3dReady(page, '#gel-topo-stage-3d');
      for (let i = 0; i < 20; i++) {
        await page.waitForTimeout(110);
        frames.push({ ...(await captureLocator(page, '#gel-topo-stage-3d')), label: `Topo f${i + 1}` });
      }
      await page.locator('#research-mode-tabs [data-res-tab="synbio"]').click();
      await page.locator('#synbio-gg-view-3d-btn').click();
      await waitFor3dReady(page, '#synbio-gg-stage-3d');
      const ggSpin = page.locator('#synbio-gg-stage-3d [id$="-spin-btn"]');
      if (await ggSpin.isVisible()) await ggSpin.click();
      for (let i = 0; i < 10; i++) {
        await page.waitForTimeout(110);
        frames.push({ ...(await captureLocator(page, '#synbio-gg-stage-3d')), label: `MoClo f${i + 1}` });
      }
      await emitModule('16_plasmid_3d', frames, { title: '16 Plasmideo Topologia + Golden Gate MoClo 3D', scope: '#synbio-gg-stage-3d', tags: ['labs', '3d'], expectMotion: false, keyIdx4: [0, 10, 21, 29] });
    }

    // ─── 17: ATLAS B-DNA / A-DNA / Z-DNA 3D ROTACAO (10+10+10 = 30 frames) ─
    if (run(17, ['atlas', '3d'])) {
      const frames = [];
      await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
      await page.locator('#atlas-3d-btn-dogma').waitFor({ state: 'visible', timeout: 12000 }).catch(() => {});
      await page.evaluate(() => document.querySelector('[data-atlas-ch="dna"]')?.click());
      await page.locator('#atlas-3d-btn-dna').waitFor({ state: 'visible', timeout: 12000 });
      await page.locator('#atlas-3d-btn-dna').click();
      await waitFor3dReady(page, '#atlas-3d-stage-dna');
      const play = page.locator('#atlas-3d-stage-dna [id$="-anim-btn"]');
      if (await play.isVisible()) await play.click();
      for (const formLabel of ['B-DNA', 'A-DNA', 'Z-DNA']) {
        const chip = page.locator('#atlas-3d-stage-dna .three-focus-bar button', { hasText: formLabel }).first();
        if (await chip.isVisible()) { await chip.click(); await waitRaf(page, 3); }
        for (let i = 0; i < 10; i++) {
          await page.waitForTimeout(110);
          frames.push({ ...(await captureLocator(page, '#atlas-3d-stage-dna')), label: `${formLabel} f${i + 1}` });
        }
      }
      await emitModule('17_bdna_canon_3d', frames, { title: '17 Atlas B/A/Z-DNA 3D (Zero Fitas Fantasmas)', scope: '#atlas-3d-stage-dna', tags: ['atlas', '3d'], keyIdx4: [2, 12, 22, 28] });
      await page.locator('.beta-mode-btn[data-mode="workbench"]').click();
    }

    // ─── 18: PATOLOGIA 3D + RNA FOLD 3D + AMINOACIDO 3D (10+10+10 = 30f) ───
    if (run(18, ['atlas', 'labs', '3d'])) {
      const frames = [];
      // Patologia (Atlas Doencas)
      await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
      await page.evaluate(() => document.querySelector('[data-atlas-ch="diseases"]')?.click());
      await page.locator('#atlas-3d-btn-diseases').click();
      await waitFor3dReady(page, '#atlas-3d-stage-diseases');
      const dPlay = page.locator('#atlas-3d-stage-diseases [id$="-anim-btn"]');
      if (await dPlay.isVisible()) await dPlay.click();
      for (let i = 0; i < 10; i++) {
        await page.waitForTimeout(110);
        frames.push({ ...(await captureLocator(page, '#atlas-3d-stage-diseases')), label: `Patol f${i + 1}` });
      }
      await page.locator('.beta-mode-btn[data-mode="workbench"]').click();

      // RNA Fold 3D
      await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
      await page.locator('#reg-mode-tabs [data-reg-tab="operon"]').click();
      await page.locator('#reg-rna-fold-card').evaluate((el) => { el.open = true; });
      await page.locator('#rna-fold-view-3d-btn').click();
      await waitFor3dReady(page, '#rna-fold-stage-3d');
      const rSpin = page.locator('#rna-fold-stage-3d [id$="-spin-btn"]');
      if (await rSpin.isVisible()) await rSpin.click();
      for (let i = 0; i < 10; i++) {
        await page.waitForTimeout(110);
        frames.push({ ...(await captureLocator(page, '#rna-fold-stage-3d')), label: `RNA3D f${i + 1}` });
      }

      // Aminoacido 3D (sem halo gigante em ballstick!)
      await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();
      await page.locator('#wb-protein-grid .aa-card').first().click();
      await page.locator('#aa-view-3d-btn').click();
      await waitFor3dReady(page, '#aa-stage-3d');
      const aSpin = page.locator('#aa-stage-3d [id$="-spin-btn"]');
      if (await aSpin.isVisible()) await aSpin.click();
      for (let i = 0; i < 10; i++) {
        await page.waitForTimeout(110);
        frames.push({ ...(await captureLocator(page, '#aa-stage-3d')), label: `AA3D f${i + 1}` });
      }
      await closeDialogs(page);
      await emitModule('18_pathology_rna_aa_3d', frames, { title: '18 Patologia + RNA Fold + Aminoacido 3D', scope: 'body', tags: ['atlas', 'labs', '3d'], expectMotion: false, keyIdx4: [2, 12, 22, 28] });
    }

    // ─── 19: SPLIT 2D+3D CURTA vs LONGA + PROTEINA 1a CLOSE-UP (30f) ───────
    if (run(19, ['studios', '2d', '3d'])) {
      const frames = [];
      const shortSeq = 'ATGGTGCACCTGACTCCT';
      const longSeq = 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTTGGTGGTGAGGCCCTGGGC';
      await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();

      await setWorkbenchSeq(page, shortSeq);
      await page.locator('#wb-replication-btn').click();
      await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="both"]').click();
      await waitFor3dReady(page, '#repl-stage-3d');
      for (const s of [2, 5, 8, 11, 14, 17, 20]) {
        await setRangeValue(page, '#repl-scrubber', s);
        frames.push({ ...(await captureLocator(page, '#replication-dialog')), label: `Repl18 s${s}` });
      }
      await closeDialogs(page);

      await setWorkbenchSeq(page, longSeq);
      await page.locator('#wb-replication-btn').click();
      await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="both"]').click();
      await waitFor3dReady(page, '#repl-stage-3d');
      for (const s of [4, 12, 20, 28, 36, 44, 52, 60]) {
        await setRangeValue(page, '#repl-scrubber', s);
        frames.push({ ...(await captureLocator(page, '#replication-dialog')), label: `Repl90 s${s}` });
      }
      await closeDialogs(page);

      await page.locator('#wb-transcription-btn').click();
      await page.locator('#transcription-dialog .ps-viewmode-seg [data-vm="both"]').click();
      await waitFor3dReady(page, '#tx-stage-3d');
      for (const s of [0, 3, 6, 9, 12, 14, 16, 17]) {
        await setRangeValue(page, '#tx-scrubber', s);
        frames.push({ ...(await captureLocator(page, '#transcription-dialog')), label: `Tx90 s${s}` });
      }
      await closeDialogs(page);

      await page.locator('#wb-protein-struct-btn').click();
      await page.locator('#prot-view-3d-btn').click();
      await waitFor3dReady(page, '#prot-stage-3d');
      await page.locator('[data-prot-level="1"]').click(); await waitRaf(page, 2);
      const pSpin = page.locator('#prot-stage-3d [id$="-spin-btn"]');
      if (await pSpin.isVisible()) await pSpin.click();
      for (let i = 0; i < 7; i++) {
        await page.waitForTimeout(110);
        frames.push({ ...(await captureLocator(page, '#prot-stage-3d')), label: `Prot1a f${i + 1}` });
      }
      await page.locator('#protein-structure-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      await closeDialogs(page);
      await page.locator('#wb-ref-list .ref-item').first().click();

      await emitModule('19_split_seq_length', frames, { title: '19 Split 2D+3D Curta vs Longa + Prot 1a', scope: 'body', tags: ['studios', '2d', '3d'], expectMotion: false, keyIdx4: [3, 10, 20, 26] });
    }

    // ─── 20: ATLAS UI + ATLAS 2D ANIMADOS + LABS 2D (30 quadros) ───────────
    if (run(20, ['atlas', 'labs', '2d'])) {
      const frames = [];
      // Atlas TOC 1o acesso vs pos-Avaliacao (em aba limpa)
      const aPage = await context.newPage();
      await aPage.goto(`${baseUrl}/beta`, { waitUntil: 'networkidle' });
      await aPage.locator('.beta-mode-btn[data-mode="atlas"]').click();
      await waitRaf(aPage, 3);
      const toc1 = { buffer: await aPage.screenshot({ type: 'jpeg', quality: 88 }), mime: 'image/jpeg', label: 'Atlas TOC 1o' };
      frames.push(toc1, { ...toc1, label: 'Atlas TOC 1o b' });

      await aPage.locator('.beta-mode-btn[data-mode="evaluation"]').click(); await waitRaf(aPage, 3);
      await aPage.locator('.beta-mode-btn[data-mode="atlas"]').click(); await waitRaf(aPage, 3);
      const toc2 = { buffer: await aPage.screenshot({ type: 'jpeg', quality: 88 }), mime: 'image/jpeg', label: 'Atlas TOC Pos-Eval' };
      frames.push(toc2, { ...toc2, label: 'Atlas TOC Pos b' });

      // Atlas Cap. Citogenetica 2D Play
      await aPage.evaluate(() => document.querySelector('[data-atlas-ch="cytogen"]')?.click());
      await waitRaf(aPage, 2);
      const cytoPlay = aPage.locator('#atlas-cyto-play');
      if (await cytoPlay.isVisible()) await cytoPlay.click();
      for (let i = 0; i < 8; i++) {
        await aPage.waitForTimeout(160);
        frames.push({ ...(await captureLocator(aPage, '#atlas-cytogen-svg')), label: `AtlasCyto f${i + 1}` });
      }

      // Atlas Cap. CRISPR 2D Play
      await aPage.evaluate(() => document.querySelector('[data-atlas-ch="crispr"]')?.click());
      await waitRaf(aPage, 2);
      const crPlay = aPage.locator('#atlas-crispr-play');
      if (await crPlay.isVisible()) await crPlay.click();
      for (let i = 0; i < 6; i++) {
        await aPage.waitForTimeout(160);
        frames.push({ ...(await captureLocator(aPage, '#atlas-crispr-svg')), label: `AtlasCRISPR f${i + 1}` });
      }
      await aPage.close();

      // Labs 2D (Operon, Epigenetica, Reparo, Meiose) - 3 frames cada = 12 frames
      const ensureVisible2d = async (scopeSel) => {
        await page.evaluate((sel) => {
          document.querySelectorAll(`${sel} .ps-viewmode-seg [data-vm="2d"]`).forEach((btn) => {
            if (btn.offsetParent !== null) btn.click();
          });
        }, scopeSel);
        await waitRaf(page, 2);
      };
      await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
      await page.locator('#reg-mode-tabs [data-reg-tab="operon"]').click();
      await ensureVisible2d('#lab-panel-regulation');
      const op2d = await captureLocator(page, '#operon-svg-host');
      for (let i = 0; i < 3; i++) frames.push({ ...op2d, label: `Operon2D #${i + 1}` });

      await page.locator('#reg-mode-tabs [data-reg-tab="epigenetics"]').click();
      await ensureVisible2d('#lab-panel-regulation');
      const ep2d = await captureLocator(page, '#epi-svg-host');
      for (let i = 0; i < 3; i++) frames.push({ ...ep2d, label: `Epi2D #${i + 1}` });

      await page.locator('#reg-mode-tabs [data-reg-tab="repair"]').click();
      await ensureVisible2d('#lab-panel-regulation');
      const rp2d = await captureLocator(page, '#repair-svg-host');
      for (let i = 0; i < 3; i++) frames.push({ ...rp2d, label: `Reparo2D #${i + 1}` });

      await page.locator('#beta-lab-switcher [data-lab="karyotype"]').click();
      await ensureVisible2d('#lab-panel-karyotype');
      const ky2d = await captureLocator(page, '#karyo-meiosis-svg');
      for (let i = 0; i < 3; i++) frames.push({ ...ky2d, label: `Meiose2D #${i + 1}` });

      await emitModule('20_atlas_and_labs_2d', frames, { title: '20 Atlas TOC/Animacoes 2D + Labs 2D SVG', scope: 'body', tags: ['atlas', 'labs', '2d'], expectMotion: false, keyIdx4: [0, 2, 7, 22] });
    }

    // Mesclar manifest.json existente sempre que execucao for parcial (modulos, suite ou grades)
    const manifestPath = path.join(outDir, 'manifest.json');
    const isFullRun = opts.suite === 'all' && opts.from <= 1 && opts.to >= TOTAL_MODULES && opts.gridList.length === 3;
    let merged = modules;
    let mergedGrids = [...opts.gridList];
    if (!isFullRun && fs.existsSync(manifestPath)) {
      try {
        const prev = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        const byId = new Map((prev.modules || []).map((m) => [m.id, m]));
        for (const m of modules) {
          const prevMod = byId.get(m.id);
          byId.set(m.id, prevMod ? { ...prevMod, ...m, files: { ...(prevMod.files || {}), ...(m.files || {}) } } : m);
        }
        merged = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
        const gridOrder = ['2x2', '3x3', '5x6'];
        const gridSet = new Set([...(prev.grids || []), ...opts.gridList]);
        mergedGrids = gridOrder.filter((g) => gridSet.has(g));
      } catch {}
    }

    const totalSvgNaN = merged.reduce((s, m) => s + (m.health?.svgNaNCount || 0), 0);
    const totalHudClipped = merged.reduce((s, m) => s + (m.health?.hudClipped || 0), 0);
    const totalBlank = merged.reduce((s, m) => s + (m.blankFrames || 0), 0);
    const totalFrozen = merged.reduce((s, m) => s + (m.frozenFrames || 0), 0);
    const totalSheets = merged.reduce((s, m) => s + Object.keys(m.files || {}).length, 0);

    const manifest = {
      version: opts.version,
      generatedAt: new Date().toISOString(),
      suite: opts.suite,
      grids: mergedGrids,
      outDir: path.relative(ROOT, outDir).replace(/\\/g, '/'),
      summary: {
        modules: merged.length,
        totalSheets,
        totalCapturedFrames: merged.reduce((s, m) => s + (m.capturedFrames || 0), 0),
        runtimeErrors: runtimeErrors.length,
        httpErrors: httpErrors.length,
        totalSvgNaN,
        totalHudClipped,
        totalBlank,
        totalFrozen
      },
      runtimeErrors,
      httpErrors,
      modules: merged
    };

    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    if (!opts.noPrune) {
      const pruned = pruneEvidence(ROOT, { keep: 2 });
      if (pruned.removed.length) {
        console.log(`[qa:visual] Retencao local: removidas versoes antigas ${pruned.removed.join(', ')}`);
      }
    }
    console.log(`\n[qa:visual] Concluido: ${manifest.summary.modules} modulos (${manifest.summary.totalSheets} folhas / ${manifest.summary.totalCapturedFrames} quadros) -> ${manifest.outDir}/manifest.json`);
    console.log(`[qa:visual] Resumo: runtimeErr=${runtimeErrors.length} | httpErr=${httpErrors.length} | svgNaN=${totalSvgNaN} | hudClip=${totalHudClipped} | blank=${totalBlank} | frozen=${totalFrozen}`);

    if (runtimeErrors.length || httpErrors.length || totalSvgNaN > 0 || totalBlank > 0) {
      if (runtimeErrors.length) console.error('Runtime errors:', runtimeErrors);
      if (httpErrors.length) console.error('HTTP errors:', httpErrors);
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    if (tempSrv) tempSrv.stop();
  }
}

main().catch((err) => {
  console.error('[qa:visual FAIL]', err);
  process.exit(1);
});
