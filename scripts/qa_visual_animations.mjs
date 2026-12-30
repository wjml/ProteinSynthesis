#!/usr/bin/env node
/**
 * scripts/qa_visual_animations.mjs
 * Pipeline automatizado de QA Visual Quadro a Quadro (2D SVG + 3D WebGL)
 * com economia de tokens: gera 13 grades 3x3 (9 frames cada) + 4 tiras 2x2
 * de alta definicao (133 quadros no total) + manifest.json com metricas reais
 * de diff de pixels, nao-branco, SVG NaN, HUD clipping e erros de runtime.
 *
 * Uso:
 *   node scripts/qa_visual_animations.mjs [--suite all|studios|labs|atlas|2d|3d] [--out dir] [--url http://...]
 */
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = process.cwd();

function detectSwVersion() {
  try {
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const m = sw.match(/protein-synthesis-beta-(v\d+)/);
    return m ? m[1] : 'v191';
  } catch {
    return 'v191';
  }
}

function parseArgs(argv) {
  const opts = { suite: 'all', out: '', url: '', from: 1, to: 99 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--suite' && argv[i + 1]) opts.suite = argv[++i];
    else if (a === '--out' && argv[i + 1]) opts.out = argv[++i];
    else if (a === '--url' && argv[i + 1]) opts.url = argv[++i];
    else if (a === '--from' && argv[i + 1]) opts.from = Math.max(1, Number(argv[++i]) || 1);
    else if (a === '--to' && argv[i + 1]) opts.to = Math.max(1, Number(argv[++i]) || 99);
  }
  const ver = detectSwVersion();
  if (!opts.out) opts.out = path.join('docs', 'logs', 'evidence', ver);
  return { ...opts, version: ver };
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
  return {
    url,
    stop: () => {
      try { child.kill(); } catch {}
    }
  };
}

/**
 * Compositor in-memory via Canvas2D do Chromium:
 * calcula nonBlankPct e diffPct entre frames consecutivos e gera PNG 3x3 ou 2x2 com cabecalhos nitidos.
 */
async function composeContactSheet(compPage, frames, { cols, rows, title, expectMotion = true }) {
  const b64Frames = frames.map((f) => ({
    b64: f.buffer.toString('base64'),
    label: f.label
  }));
  const res = await compPage.evaluate(async ({ items, cols, rows, title, expectMotion }) => {
    const tileW = cols === 3 ? 620 : 940;
    const tileH = cols === 3 ? 356 : 496;
    const headH = 26;
    const pad = 12;
    const topBanner = 34;
    const totalW = pad + cols * (tileW + pad);
    const totalH = topBanner + pad + rows * (tileH + headH + pad);

    const canvas = document.createElement('canvas');
    canvas.width = totalW;
    canvas.height = totalH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, totalW, totalH);

    // Top banner
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, totalW, topBanner);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
    ctx.fillText(title, 14, 22);

    // Offscreen sampling canvas for fast pixel diff (240x150)
    const sampleW = 240;
    const sampleH = 150;
    const sCanvas = document.createElement('canvas');
    sCanvas.width = sampleW;
    sCanvas.height = sampleH;
    const sCtx = sCanvas.getContext('2d', { willReadFrequently: true });

    let prevData = null;
    const metrics = [];

    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      const img = new Image();
      img.src = `data:image/png;base64,${it.b64}`;
      await img.decode();

      // Sample pixels for nonBlankPct and diffPct
      sCtx.clearRect(0, 0, sampleW, sampleH);
      sCtx.drawImage(img, 0, 0, sampleW, sampleH);
      const data = sCtx.getImageData(0, 0, sampleW, sampleH).data;
      const totalPx = sampleW * sampleH;
      // Dominant background = corner pixel (2,2)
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

      const frozen = Boolean(expectMotion && diffPct !== null && diffPct < 0.05);
      metrics.push({ idx: idx + 1, label: it.label, nonBlankPct, diffPct, frozen });

      // Draw tile
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const x = pad + c * (tileW + pad);
      const y = topBanner + pad + r * (tileH + headH + pad);

      // Header bar
      ctx.fillStyle = frozen ? '#7f1d1d' : '#1e293b';
      ctx.fillRect(x, y, tileW, headH);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 12px ui-monospace, SFMono-Regular, Consolas, monospace';
      const diffStr = diffPct === null ? 'Δ=base' : `Δ=${diffPct.toFixed(1)}%`;
      const warnTag = frozen ? ' [STATIC!]' : '';
      ctx.fillText(`#${idx + 1} | ${it.label} | ${diffStr}${warnTag}`, x + 8, y + 17);

      // Image frame (aspect-preserving contain on dark slate)
      ctx.fillStyle = '#0b1120';
      ctx.fillRect(x, y + headH, tileW, tileH);
      const scale = Math.min(tileW / img.naturalWidth, tileH / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const dx = x + (tileW - dw) / 2;
      const dy = y + headH + (tileH - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);

      // Crisp border
      ctx.strokeStyle = frozen ? '#ef4444' : '#334155';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, tileW, headH + tileH);
    }

    const dataUrl = canvas.toDataURL('image/png');
    return { b64: dataUrl.split(',')[1], metrics };
  }, { items: b64Frames, cols, rows, title, expectMotion });

  return {
    pngBuffer: Buffer.from(res.b64, 'base64'),
    metrics: res.metrics
  };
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
      await page.waitForTimeout(260);
      return true;
    }
    await page.waitForTimeout(120);
  }
  return false;
}

async function inspectDomHealth(page, scopeSelector) {
  return page.evaluate((sel) => {
    const root = document.querySelector(sel) || document.body;
    let svgNaNCount = 0;
    for (const svg of root.querySelectorAll('svg')) {
      const html = svg.innerHTML || '';
      if (/\b(NaN|Infinity)\b/.test(html)) svgNaNCount++;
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
  await page.waitForTimeout(180);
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
  await page.waitForTimeout(220);
}

async function closeDialogs(page) {
  await page.evaluate(() => {
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  });
  await page.waitForTimeout(120);
}

async function captureLocator(page, selector) {
  const loc = page.locator(selector).first();
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(80);
  return loc.screenshot({ animations: 'allow' });
}

function shouldRun(suite, tags, num = 1, from = 1, to = 99) {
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
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']
  });

  const sheets = [];
  const runtimeErrors = [];
  const httpErrors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const compPage = await context.newPage();
    await compPage.setContent('<!doctype html><html><body style="margin:0;background:#0f172a"></body></html>');

    page.on('pageerror', (e) => runtimeErrors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') runtimeErrors.push(`console: ${m.text()}`);
    });
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('favicon')) {
        httpErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    // Dismiss onboarding first-visit banner & POE mask via localStorage before boot
    await page.addInitScript(() => {
      try {
        localStorage.setItem('proteinSynthesis.onboardSeen.v1', '1');
        localStorage.setItem('proteinSynthesis.welcomeTourSeen', '1');
        localStorage.setItem('proteinSynthesis.seenModuleGuides', JSON.stringify([
          'synthesis', 'dogma', 'mendel', 'crispr', 'popgen',
          'pedigree', 'karyotype', 'research', 'regulation', 'clinical'
        ]));
        localStorage.setItem('proteinSynthesis.viewMode3d', '2d');
        localStorage.setItem('proteinSynthesis.poeMode', 'off');
      } catch {}
    });

    await page.goto(`${baseUrl}/beta`, { waitUntil: 'networkidle' });
    await page.locator('#wb-ref-list .ref-item').first().click();
    await page.evaluate(() => document.querySelector('.layer-btn[data-layer-target="advanced"]')?.click());
    await page.waitForTimeout(250);

    const saveSheet = async (filename, frames, { cols, rows, title, expectMotion = true, scope = 'body', tags = [] }) => {
      const health = await inspectDomHealth(page, scope);
      const { pngBuffer, metrics } = await composeContactSheet(compPage, frames, { cols, rows, title, expectMotion });
      fs.writeFileSync(path.join(outDir, filename), pngBuffer);
      const diffs = metrics.map((m) => m.diffPct).filter((d) => d !== null);
      const frozenFrames = metrics.filter((m) => m.frozen).length;
      const blankFrames = metrics.filter((m) => m.nonBlankPct < 0.3).length;
      const entry = {
        file: filename,
        title,
        tags,
        grid: `${cols}x${rows}`,
        frameCount: frames.length,
        minDiffPct: diffs.length ? Math.min(...diffs) : null,
        maxDiffPct: diffs.length ? Math.max(...diffs) : null,
        frozenFrames,
        blankFrames,
        health,
        frames: metrics
      };
      sheets.push(entry);
      const diffRange = diffs.length ? `${entry.minDiffPct.toFixed(1)}-${entry.maxDiffPct.toFixed(1)}%` : 'n/a';
      console.log(`[qa:visual] ${filename} (${frames.length}f) | Δ=${diffRange} | frozen=${frozenFrames} | blank=${blankFrames} | NaN=${health.svgNaNCount} | hudClip=${health.hudClipped}`);
    };

    // ─── 01 & 02: REPLICACAO 2D & 3D (9 frames 0%..100%) ───────────────────
    if (shouldRun(opts.suite, ['studios', '2d'], 1, opts.from)) {
      await page.locator('#wb-replication-btn').click();
      await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      const b = await getRangeBounds(page, '#repl-scrubber');
      const frames = [];
      for (let i = 0; i < 9; i++) {
        const val = Math.round(b.min + ((b.max - b.min) * i) / 8);
        await setRangeValue(page, '#repl-scrubber', val);
        frames.push({ buffer: await captureLocator(page, '#repl-stage'), label: `step ${val}/${b.max}` });
      }
      await saveSheet('01_replication_2d_3x3.png', frames, { cols: 3, rows: 3, title: '01 Replicacao 2D SVG (0%..100%)', scope: '#replication-dialog', tags: ['studios', '2d'] });
      await closeDialogs(page);
    }

    if (shouldRun(opts.suite, ['studios', '3d'], 2, opts.from)) {
      await page.locator('#wb-replication-btn').click();
      await page.locator('#repl-view-3d-btn').click();
      await waitFor3dReady(page, '#repl-stage-3d');
      const b = await getRangeBounds(page, '#repl-scrubber');
      const frames = [];
      for (let i = 0; i < 9; i++) {
        const val = Math.round(b.min + ((b.max - b.min) * i) / 8);
        await setRangeValue(page, '#repl-scrubber', val);
        frames.push({ buffer: await captureLocator(page, '#repl-stage-3d'), label: `step ${val}/${b.max}` });
      }
      await saveSheet('02_replication_3d_3x3.png', frames, { cols: 3, rows: 3, title: '02 Replicacao 3D WebGL (0%..100%)', scope: '#repl-stage-3d', tags: ['studios', '3d'] });
      await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      await closeDialogs(page);
    }

    // ─── 03 & 04: TRANSCRICAO & SPLICING 2D & 3D (9 frames) ────────────────
    if (shouldRun(opts.suite, ['studios', '2d'], 3, opts.from)) {
      await page.locator('#wb-transcription-btn').click();
      await page.locator('#transcription-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      const b = await getRangeBounds(page, '#tx-scrubber');
      const frames = [];
      for (let i = 0; i < 9; i++) {
        const val = Math.round(b.min + ((b.max - b.min) * i) / 8);
        await setRangeValue(page, '#tx-scrubber', val);
        const phase = await page.locator('#tx-hud-phase').textContent().catch(() => '');
        frames.push({ buffer: await captureLocator(page, '#tx-stage'), label: `s${val} ${(phase || '').trim().slice(0, 18)}` });
      }
      await saveSheet('03_transcription_2d_3x3.png', frames, { cols: 3, rows: 3, title: '03 Transcricao & Splicing 2D SVG (0%..100%)', scope: '#transcription-dialog', tags: ['studios', '2d'] });
      await closeDialogs(page);
    }

    if (shouldRun(opts.suite, ['studios', '3d'], 4, opts.from)) {
      await page.locator('#wb-transcription-btn').click();
      await page.locator('#tx-view-3d-btn').click();
      await waitFor3dReady(page, '#tx-stage-3d');
      const b = await getRangeBounds(page, '#tx-scrubber');
      const frames = [];
      for (let i = 0; i < 9; i++) {
        const val = Math.round(b.min + ((b.max - b.min) * i) / 8);
        await setRangeValue(page, '#tx-scrubber', val);
        const phase = await page.locator('#tx-hud-phase').textContent().catch(() => '');
        frames.push({ buffer: await captureLocator(page, '#tx-stage-3d'), label: `s${val} ${(phase || '').trim().slice(0, 18)}` });
      }
      await saveSheet('04_transcription_3d_3x3.png', frames, { cols: 3, rows: 3, title: '04 Transcricao & Splicing 3D WebGL (0%..100%)', scope: '#tx-stage-3d', tags: ['studios', '3d'] });
      await page.locator('#transcription-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      await closeDialogs(page);
    }

    // ─── 05 & 06: RIBOSSOMO / TRADUCAO 2D & 3D (9 frames) ──────────────────
    if (shouldRun(opts.suite, ['studios', '2d'], 5, opts.from)) {
      await page.locator('#wb-ribosome-btn').click();
      await page.locator('#ribosome-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      const b = await getRangeBounds(page, '#ribo-scrubber');
      const frames = [];
      for (let i = 0; i < 9; i++) {
        const val = Math.round(b.min + ((b.max - b.min) * i) / 8);
        await setRangeValue(page, '#ribo-scrubber', val);
        frames.push({ buffer: await captureLocator(page, '#ribo-stage'), label: `codon ${val}/${b.max}` });
      }
      await saveSheet('05_ribosome_2d_3x3.png', frames, { cols: 3, rows: 3, title: '05 Traducao / Ribossomo 2D SVG (0%..100%)', scope: '#ribosome-dialog', tags: ['studios', '2d'] });
      await closeDialogs(page);
    }

    if (shouldRun(opts.suite, ['studios', '3d'], 6, opts.from)) {
      await page.locator('#wb-ribosome-btn').click();
      await page.locator('#ribo-view-3d-btn').click();
      await waitFor3dReady(page, '#ribo-stage-3d');
      const b = await getRangeBounds(page, '#ribo-scrubber');
      const frames = [];
      for (let i = 0; i < 9; i++) {
        const val = Math.round(b.min + ((b.max - b.min) * i) / 8);
        await setRangeValue(page, '#ribo-scrubber', val);
        frames.push({ buffer: await captureLocator(page, '#ribo-stage-3d'), label: `codon ${val}/${b.max}` });
      }
      await saveSheet('06_ribosome_3d_3x3.png', frames, { cols: 3, rows: 3, title: '06 Traducao / Ribossomo 3D WebGL (0%..100%)', scope: '#ribo-stage-3d', tags: ['studios', '3d'] });
      await page.locator('#ribosome-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      await closeDialogs(page);
    }

    // ─── 07 & 08: ESTRUTURA PROTEICA 2D & 3D (9 estados) ───────────────────
    if (shouldRun(opts.suite, ['studios', '2d'], 7, opts.from)) {
      await page.locator('#wb-protein-struct-btn').click();
      await page.locator('#protein-structure-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      const frames = [];
      await page.locator('[data-prot-level="1"]').click(); await page.waitForTimeout(160);
      frames.push({ buffer: await captureLocator(page, '#prot-struct-svg'), label: '1a Primaria' });
      await page.locator('[data-prot-level="2"]').click(); await page.waitForTimeout(160);
      frames.push({ buffer: await captureLocator(page, '#prot-struct-svg'), label: '2a Secundaria' });
      await page.locator('[data-prot-level="3"]').click(); await page.waitForTimeout(160);
      for (const t of [37, 55, 70, 85]) {
        await setRangeValue(page, '#prot-temp-slider', t);
        frames.push({ buffer: await captureLocator(page, '#prot-struct-svg'), label: `3a T=${t}C` });
      }
      await setRangeValue(page, '#prot-temp-slider', 37);
      await setRangeValue(page, '#prot-ph-slider', 2);
      frames.push({ buffer: await captureLocator(page, '#prot-struct-svg'), label: '3a pH=2' });
      await setRangeValue(page, '#prot-ph-slider', 7.4);
      await page.locator('[data-prot-level="4"]').click(); await page.waitForTimeout(160);
      await page.locator('#prot-hba-btn').click().catch(() => {}); await page.waitForTimeout(160);
      frames.push({ buffer: await captureLocator(page, '#prot-struct-svg'), label: '4a HbA' });
      await page.locator('#prot-hbs-btn').click().catch(() => {}); await page.waitForTimeout(160);
      frames.push({ buffer: await captureLocator(page, '#prot-struct-svg'), label: '4a HbS' });
      await saveSheet('07_protein_2d_3x3.png', frames, { cols: 3, rows: 3, title: '07 Estrutura Proteica 2D SVG (1a-4a + Desnaturacao)', scope: '#protein-structure-dialog', tags: ['studios', '2d'] });
      await closeDialogs(page);
    }

    if (shouldRun(opts.suite, ['studios', '3d'], 8, opts.from)) {
      await page.locator('#wb-protein-struct-btn').click();
      await page.locator('#prot-view-3d-btn').click();
      await waitFor3dReady(page, '#prot-stage-3d');
      const frames = [];
      await page.locator('[data-prot-level="1"]').click(); await page.waitForTimeout(220);
      frames.push({ buffer: await captureLocator(page, '#prot-stage-3d'), label: '1a Primaria' });
      await setRangeValue(page, '#prot-scrubber', 50);
      frames.push({ buffer: await captureLocator(page, '#prot-stage-3d'), label: 'Morph 1->2' });
      await page.locator('[data-prot-level="2"]').click(); await page.waitForTimeout(220);
      frames.push({ buffer: await captureLocator(page, '#prot-stage-3d'), label: '2a Secundaria' });
      await setRangeValue(page, '#prot-scrubber', 150);
      frames.push({ buffer: await captureLocator(page, '#prot-stage-3d'), label: 'Morph 2->3' });
      await page.locator('[data-prot-level="3"]').click(); await page.waitForTimeout(220);
      for (const t of [37, 55, 70, 85]) {
        await setRangeValue(page, '#prot-temp-slider', t);
        frames.push({ buffer: await captureLocator(page, '#prot-stage-3d'), label: `3a T=${t}C` });
      }
      await setRangeValue(page, '#prot-temp-slider', 37);
      await page.locator('[data-prot-level="4"]').click(); await page.waitForTimeout(220);
      await page.locator('#prot-hbs-btn').click().catch(() => {}); await page.waitForTimeout(220);
      frames.push({ buffer: await captureLocator(page, '#prot-stage-3d'), label: '4a HbS' });
      await saveSheet('08_protein_3d_3x3.png', frames, { cols: 3, rows: 3, title: '08 Estrutura Proteica 3D WebGL (1a-4a + Desnaturacao)', scope: '#prot-stage-3d', tags: ['studios', '3d'] });
      await page.locator('#protein-structure-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      await closeDialogs(page);
    }

    // ─── 09 & 10: DOGMA CENTRAL 2D & 3D (9 progressos) ─────────────────────
    const dogmaPts = [2, 12, 24, 36, 46, 56, 68, 80, 95];
    if (shouldRun(opts.suite, ['studios', 'labs', '2d'], 9, opts.from)) {
      await page.locator('#beta-lab-switcher [data-lab="dogma"]').click();
      await page.locator('#lab-panel-dogma .ps-viewmode-seg [data-vm="2d"]').click().catch(() => {});
      await page.waitForTimeout(200);
      const frames = [];
      for (const p of dogmaPts) {
        await setRangeValue(page, '#dogma-scrubber', p);
        frames.push({ buffer: await captureLocator(page, '#dogma-unified-svg'), label: `p=${p}%` });
      }
      await saveSheet('09_dogma_2d_3x3.png', frames, { cols: 3, rows: 3, title: '09 Dogma Central 2D SVG (Atos 1-5)', scope: '#lab-panel-dogma', tags: ['studios', 'labs', '2d'] });
    }

    if (shouldRun(opts.suite, ['studios', 'labs', '3d'], 10, opts.from)) {
      await page.locator('#beta-lab-switcher [data-lab="dogma"]').click();
      await page.locator('#dogma-view-3d-btn').click();
      await waitFor3dReady(page, '#dogma-stage-3d');
      const frames = [];
      for (const p of dogmaPts) {
        await setRangeValue(page, '#dogma-scrubber', p);
        frames.push({ buffer: await captureLocator(page, '#dogma-stage-3d'), label: `p=${p}%` });
      }
      await saveSheet('10_dogma_3d_3x3.png', frames, { cols: 3, rows: 3, title: '10 Dogma Central 3D WebGL (Atos 1-5)', scope: '#dogma-stage-3d', tags: ['studios', 'labs', '3d'] });
      await page.locator('#lab-panel-dogma .ps-viewmode-seg [data-vm="2d"]').click().catch(() => {});
    }

    // ─── 11: CARIOTIPO / CITOGENETICA 3D AO VIVO (9 frames Play) ───────────
    if (shouldRun(opts.suite, ['labs', '3d'], 11, opts.from)) {
      await page.locator('#beta-lab-switcher [data-lab="karyotype"]').click();
      await page.locator('#karyo-meiosis-3d-btn').click();
      await waitFor3dReady(page, '#karyo-meiosis-stage-3d');
      const playBtn = page.locator('#karyo-meiosis-stage-3d [id$="-anim-btn"]');
      if (await playBtn.isVisible()) await playBtn.click();
      const frames = [];
      for (let i = 0; i < 9; i++) {
        await page.waitForTimeout(340);
        frames.push({ buffer: await captureLocator(page, '#karyo-meiosis-stage-3d'), label: `Play t+${(i + 1) * 340}ms` });
      }
      await saveSheet('11_karyotype_3d_3x3.png', frames, { cols: 3, rows: 3, title: '11 Cariotipo / Meiose 3D Play Continuo (60fps)', scope: '#karyo-meiosis-stage-3d', tags: ['labs', '3d'] });
    }

    // ─── 12: REGULACAO, EPIGENETICA & REPARO 3D AO VIVO (3+3+3 frames) ─────
    if (shouldRun(opts.suite, ['labs', '3d'], 12, opts.from)) {
      await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
      const frames = [];
      // Operon lac ON
      await page.locator('#reg-mode-tabs [data-reg-tab="operon"]').click();
      await page.locator('#operon-view-3d-btn').click();
      await waitFor3dReady(page, '#operon-stage-3d');
      const opPlay = page.locator('#operon-stage-3d [id$="-anim-btn"]');
      if (await opPlay.isVisible()) await opPlay.click();
      for (let i = 0; i < 3; i++) {
        await page.waitForTimeout(320);
        frames.push({ buffer: await captureLocator(page, '#operon-stage-3d'), label: `Operon f${i + 1}` });
      }
      // Epigenetica / Cromatina
      await page.locator('#reg-mode-tabs [data-reg-tab="epigenetics"]').click();
      await page.locator('#epi-view-3d-btn').click();
      await waitFor3dReady(page, '#epi-stage-3d');
      const epiPlay = page.locator('#epi-stage-3d [id$="-anim-btn"]');
      if (await epiPlay.isVisible()) await epiPlay.click();
      for (let i = 0; i < 3; i++) {
        await page.waitForTimeout(320);
        frames.push({ buffer: await captureLocator(page, '#epi-stage-3d'), label: `Cromatina f${i + 1}` });
      }
      // Reparo / PARPi
      await page.locator('#reg-mode-tabs [data-reg-tab="repair"]').click();
      await page.locator('#repair-view-3d-btn').click();
      await waitFor3dReady(page, '#repair-stage-3d');
      const repPlay = page.locator('#repair-stage-3d [id$="-anim-btn"]');
      if (await repPlay.isVisible()) await repPlay.click();
      for (let i = 0; i < 3; i++) {
        await page.waitForTimeout(320);
        frames.push({ buffer: await captureLocator(page, '#repair-stage-3d'), label: `Reparo f${i + 1}` });
      }
      await saveSheet('12_regulation_3d_3x3.png', frames, { cols: 3, rows: 3, title: '12 Regulacao 3D Play Continuo (Operon + Cromatina + Reparo)', scope: '#repair-stage-3d', tags: ['labs', '3d'] });
    }

    // ─── 13: LABS EXTRA 3D (CRISPR + Plasmideo + GG + AA + RNA) ───────────
    if (shouldRun(opts.suite, ['labs', '3d'], 13, opts.from)) {
      const frames = [];
      // CRISPR Cas9 (3 frames Play) + Cas12a
      await page.locator('#beta-lab-switcher [data-lab="crispr"]').click();
      await page.locator('#crispr-view-3d-btn').click();
      await waitFor3dReady(page, '#crispr-stage-3d');
      const crPlay = page.locator('#crispr-stage-3d [id$="-anim-btn"]');
      if (await crPlay.isVisible()) await crPlay.click();
      for (let i = 0; i < 3; i++) {
        await page.waitForTimeout(300);
        frames.push({ buffer: await captureLocator(page, '#crispr-stage-3d'), label: `CRISPR Cas9 f${i + 1}` });
      }
      await page.locator('#crispr-nuclease').selectOption('cas12a');
      await page.waitForTimeout(320);
      frames.push({ buffer: await captureLocator(page, '#crispr-stage-3d'), label: 'CRISPR Cas12a' });

      // Plasmideo Topologia (2 frames) + Golden Gate + RNA Fold
      await page.locator('#beta-lab-switcher [data-lab="research"]').click();
      await page.locator('#research-mode-tabs [data-res-tab="pcr"]').click();
      await page.locator('#gel-topo-3d-btn').click();
      await waitFor3dReady(page, '#gel-topo-stage-3d');
      frames.push({ buffer: await captureLocator(page, '#gel-topo-stage-3d'), label: 'Plasmideo f1' });
      await page.waitForTimeout(420);
      frames.push({ buffer: await captureLocator(page, '#gel-topo-stage-3d'), label: 'Plasmideo f2' });

      await page.locator('#research-mode-tabs [data-res-tab="synbio"]').click();
      await page.locator('#synbio-gg-view-3d-btn').click();
      await waitFor3dReady(page, '#synbio-gg-stage-3d');
      frames.push({ buffer: await captureLocator(page, '#synbio-gg-stage-3d'), label: 'Golden Gate 3D' });

      // RNA Fold 3D (fica na aba Regulacao -> Operon dentro de <details id="reg-rna-fold-card">)
      await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
      await page.locator('#reg-mode-tabs [data-reg-tab="operon"]').click();
      const rnaDetails = page.locator('#reg-rna-fold-card');
      await rnaDetails.evaluate((el) => { el.open = true; });
      await page.locator('#rna-fold-view-3d-btn').click();
      await waitFor3dReady(page, '#rna-fold-stage-3d');
      frames.push({ buffer: await captureLocator(page, '#rna-fold-stage-3d'), label: 'RNA Fold 3D' });

      // Aminoacido 3D (via Bancada)
      await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();
      await page.locator('#wb-protein-grid .aa-card').first().click();
      await page.locator('#aa-view-3d-btn').click();
      await waitFor3dReady(page, '#aa-stage-3d');
      frames.push({ buffer: await captureLocator(page, '#aa-stage-3d'), label: 'Aminoacido 3D' });
      await closeDialogs(page);

      await saveSheet('13_labs_extra_3d_3x3.png', frames, { cols: 3, rows: 3, title: '13 Labs Extra 3D (CRISPR, Plasmideo, Golden Gate, RNA, AA)', scope: 'body', tags: ['labs', '3d'] });
    }

    // ─── 14: TIRA 2x2 SPLIT 2D+3D CURTA vs LONGA + PROTEINA 1a CLOSE-UP ───
    if (shouldRun(opts.suite, ['studios', '2d', '3d'], 14, opts.from, opts.to)) {
      const frames = [];
      const shortSeq = 'ATGGTGCACCTGACTCCT';
      const longSeq = 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTTGGTGGTGAGGCCCTGGGC';

      await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();
      await setWorkbenchSeq(page, shortSeq);
      await page.locator('#wb-replication-btn').click();
      await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="both"]').click();
      await waitFor3dReady(page, '#repl-stage-3d');
      await setRangeValue(page, '#repl-scrubber', 8);
      frames.push({ buffer: await captureLocator(page, '#replication-dialog .repl-stage-grid, #replication-dialog .studio-split-body, #replication-dialog'), label: 'Repl 2D+3D 18pb' });
      await closeDialogs(page);

      await setWorkbenchSeq(page, longSeq);
      await page.locator('#wb-replication-btn').click();
      await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="both"]').click();
      await waitFor3dReady(page, '#repl-stage-3d');
      await setRangeValue(page, '#repl-scrubber', 32);
      frames.push({ buffer: await captureLocator(page, '#replication-dialog .repl-stage-grid, #replication-dialog .studio-split-body, #replication-dialog'), label: 'Repl 2D+3D 90pb' });
      await closeDialogs(page);

      await page.locator('#wb-transcription-btn').click();
      await page.locator('#transcription-dialog .ps-viewmode-seg [data-vm="both"]').click();
      await waitFor3dReady(page, '#tx-stage-3d');
      await setRangeValue(page, '#tx-scrubber', 14);
      frames.push({ buffer: await captureLocator(page, '#transcription-dialog .studio-split-body, #transcription-dialog'), label: 'Tx 2D+3D 90pb' });
      await closeDialogs(page);

      await page.locator('#wb-protein-struct-btn').click();
      await page.locator('#prot-view-3d-btn').click();
      await waitFor3dReady(page, '#prot-stage-3d');
      await page.locator('[data-prot-level="1"]').click();
      await page.waitForTimeout(240);
      frames.push({ buffer: await captureLocator(page, '#prot-stage-3d'), label: 'Proteina 1a Close-up' });
      await page.locator('#protein-structure-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      await closeDialogs(page);

      await saveSheet('14_split_seq_length_2x2.png', frames, { cols: 2, rows: 2, title: '14 Split 2D+3D Curta vs Longa + Proteina 1a Close-up', expectMotion: false, scope: 'body', tags: ['studios', '2d', '3d'] });
      await page.locator('#wb-ref-list .ref-item').first().click();
    }

    // ─── 15: TIRA 2x2 PROTEINA 3D PRESETS ALTA RESOLUCAO ──────────────────
    if (shouldRun(opts.suite, ['studios', '3d'], 15, opts.from, opts.to)) {
      const frames = [];
      await page.locator('#wb-protein-struct-btn').click();
      await page.locator('#prot-view-3d-btn').click();
      await waitFor3dReady(page, '#prot-stage-3d');
      await page.locator('[data-prot-level="1"]').click(); await page.waitForTimeout(220);
      frames.push({ buffer: await captureLocator(page, '#prot-stage-3d'), label: '1a Bancada (ribbon/CA)' });
      await page.locator('[data-prot-level="2"]').click(); await page.waitForTimeout(220);
      frames.push({ buffer: await captureLocator(page, '#prot-stage-3d'), label: '2a Alfa/Beta Bishop' });
      await page.locator('[data-prot-level="3"]').click();
      await page.locator('#prot-preset-select').selectOption('insulin').catch(() => {});
      await page.waitForTimeout(260);
      frames.push({ buffer: await captureLocator(page, '#prot-stage-3d'), label: '3a Insulina' });
      await page.locator('[data-prot-level="4"]').click();
      await page.locator('#prot-preset-select').selectOption('hemoglobin').catch(() => {});
      await page.locator('#prot-hbs-btn').click().catch(() => {});
      await page.waitForTimeout(260);
      frames.push({ buffer: await captureLocator(page, '#prot-stage-3d'), label: '4a Hemoglobina HbS' });
      await saveSheet('15_protein_presets_2x2.png', frames, { cols: 2, rows: 2, title: '15 Proteina 3D Presets Alta Definicao (1a-4a)', expectMotion: false, scope: '#prot-stage-3d', tags: ['studios', '3d'] });
      await page.locator('#protein-structure-dialog .ps-viewmode-seg [data-vm="2d"]').click();
      await closeDialogs(page);
    }

    // ─── 16: TIRA 2x2 LABS 2D (Operon, Epigenetica, Reparo, Citogenetica) ─
    if (shouldRun(opts.suite, ['labs', '2d'], 16, opts.from, opts.to)) {
      const frames = [];
      await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
      await page.locator('#reg-mode-tabs [data-reg-tab="operon"]').click();
      await page.locator('#lab-panel-regulation .ps-viewmode-seg [data-vm="2d"]').first().click().catch(() => {});
      await page.waitForTimeout(180);
      frames.push({ buffer: await captureLocator(page, '#operon-svg-host'), label: 'Operon 2D SVG' });

      await page.locator('#reg-mode-tabs [data-reg-tab="epigenetics"]').click();
      await page.waitForTimeout(180);
      frames.push({ buffer: await captureLocator(page, '#epi-svg-host'), label: 'Epigenetica 2D SVG' });

      await page.locator('#reg-mode-tabs [data-reg-tab="repair"]').click();
      await page.waitForTimeout(180);
      frames.push({ buffer: await captureLocator(page, '#repair-svg-host'), label: 'Reparo 2D SVG' });

      await page.locator('#beta-lab-switcher [data-lab="karyotype"]').click();
      await page.waitForTimeout(180);
      frames.push({ buffer: await captureLocator(page, '#karyo-meiosis-svg'), label: 'Meiose / Cariotipo 2D SVG' });

      await saveSheet('16_regulation_2d_and_cytogen_2x2.png', frames, { cols: 2, rows: 2, title: '16 Labs 2D SVG (Operon, Epigenetica, Reparo, Meiose)', expectMotion: false, scope: 'body', tags: ['labs', '2d'] });
    }

    // ─── 17: TIRA 2x2 ATLAS TOC (ANTES/DEPOIS EVAL) + ATLAS 3D ────────────
    if (shouldRun(opts.suite, ['atlas', '2d', '3d'], 17, opts.from, opts.to)) {
      const frames = [];
      // Fresh page para garantir 1o acesso ao Atlas ANTES de abrir Avaliacao
      const atlasPage = await context.newPage();
      await atlasPage.goto(`${baseUrl}/beta`, { waitUntil: 'networkidle' });
      await atlasPage.locator('.beta-mode-btn[data-mode="atlas"]').click();
      await atlasPage.waitForTimeout(300);
      frames.push({ buffer: await atlasPage.screenshot({ fullPage: false }), label: 'Atlas TOC 1o Acesso' });

      // Ir para Avaliacao e voltar para Atlas
      await atlasPage.locator('.beta-mode-btn[data-mode="evaluation"]').click();
      await atlasPage.waitForTimeout(260);
      await atlasPage.locator('.beta-mode-btn[data-mode="atlas"]').click();
      await atlasPage.waitForTimeout(300);
      frames.push({ buffer: await atlasPage.screenshot({ fullPage: false }), label: 'Atlas TOC Apos Avaliacao' });

      // Atlas Cap. DNA 3D
      await atlasPage.evaluate(() => document.querySelector('[data-atlas-ch="dna"]')?.click());
      await atlasPage.locator('#atlas-3d-btn-dna').click();
      await waitFor3dReady(atlasPage, '#atlas-3d-stage-dna');
      frames.push({ buffer: await captureLocator(atlasPage, '#atlas-3d-stage-dna'), label: 'Atlas Cap. DNA 3D' });

      // Atlas Cap. Doencas 3D
      await atlasPage.evaluate(() => document.querySelector('[data-atlas-ch="diseases"]')?.click());
      await atlasPage.locator('#atlas-3d-btn-diseases').click();
      await waitFor3dReady(atlasPage, '#atlas-3d-stage-diseases');
      frames.push({ buffer: await captureLocator(atlasPage, '#atlas-3d-stage-diseases'), label: 'Atlas Cap. Doencas 3D' });

      await atlasPage.close();
      await saveSheet('17_atlas_ui_and_3d_2x2.png', frames, { cols: 2, rows: 2, title: '17 Atlas TOC (1o Acesso vs Apos Eval) + Capitulos 3D', expectMotion: false, scope: 'body', tags: ['atlas', '2d', '3d'] });
    }

    const manifestPath = path.join(outDir, 'manifest.json');
    let mergedSheets = sheets;
    if (opts.from > 1 && fs.existsSync(manifestPath)) {
      try {
        const prev = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        const byFile = new Map((prev.sheets || []).map((s) => [s.file, s]));
        for (const s of sheets) byFile.set(s.file, s);
        mergedSheets = [...byFile.values()].sort((a, b) => a.file.localeCompare(b.file));
      } catch {}
    }

    const totalSvgNaN = mergedSheets.reduce((s, sh) => s + (sh.health?.svgNaNCount || 0), 0);
    const totalHudClipped = mergedSheets.reduce((s, sh) => s + (sh.health?.hudClipped || 0), 0);
    const totalBlank = mergedSheets.reduce((s, sh) => s + (sh.blankFrames || 0), 0);
    const totalFrozen = mergedSheets.reduce((s, sh) => s + (sh.frozenFrames || 0), 0);

    const manifest = {
      version: opts.version,
      generatedAt: new Date().toISOString(),
      suite: opts.suite,
      outDir: path.relative(ROOT, outDir).replace(/\\/g, '/'),
      summary: {
        sheets: mergedSheets.length,
        totalFrames: mergedSheets.reduce((s, sh) => s + sh.frameCount, 0),
        runtimeErrors: runtimeErrors.length,
        httpErrors: httpErrors.length,
        totalSvgNaN,
        totalHudClipped,
        totalBlank,
        totalFrozen
      },
      runtimeErrors,
      httpErrors,
      sheets: mergedSheets
    };

    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    console.log(`\n[qa:visual] Concluido: ${manifest.summary.sheets} folhas (${manifest.summary.totalFrames} quadros) -> ${manifest.outDir}/manifest.json`);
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
