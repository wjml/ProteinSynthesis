/**
 * scripts/build_prod.mjs
 * Pipeline de build de produção (dist/) para ProteinSynthesis 3.0 (v137+):
 * - Bundling ESM com code-splitting (esbuild) + Web Worker isolado com hash
 * - Classificação determinística em 3 tiers via esbuild metafile (H=60fps SVG, S=sensível, M=UI)
 * - Ofuscação seletiva CSP-safe (browser-no-eval, zero eval/Function, wrappersType: 'function')
 * - Minificação HTML segura + extração dos 17 <template data-lazy-tpl> para dist/fragments/
 * - dist/sw.js minificado/ofuscado sem expor lista de chunks
 * - Marca d'água criptográfica HMAC de autoria + pré-compressão estática Brotli q=11 e Gzip 9
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import JavaScriptObfuscator from 'javascript-obfuscator';
import { env } from '../src/server/env.js';
import { buildVendorThree } from './build_vendor_three.mjs';

const brotliCompressAsync = promisify(zlib.brotliCompress);
const gzipAsync = promisify(zlib.gzip);

async function runPool(items, concurrency, fn) {
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      await fn(items[i], i);
    }
  });
  await Promise.all(workers);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const COMPRESSIBLE_EXT_RE = /\.(?:js|css|html|json|svg)$/i;
const FORBIDDEN_EVAL_RE = /\beval\s*\(|\bnew\s+Function\s*\(/;
const SENSITIVE_INPUT_RE = /(?:session_client|telemetry|evaluation_studio|pedagogy_|quiz_bank|guides_data|bioinformatics)\.js$/i;
const HOT_RENDERER_INPUT_RE = /(?:_renderer|svg_3d_defs|svg_scene_pool|dna_glyphs|replication_primitives|visuals_|aa_svg_structures|three[\\/]|_3d)\.js$/i;
const BLOCK_TAGS = 'html|head|body|meta|link|title|header|nav|main|section|article|aside|footer|div|dialog|template|form|fieldset|table|thead|tbody|tr|td|th|ul|ol|li|dl|dt|dd|details|summary|h[1-6]|p|hr|br|select|option|optgroup|script|style';
const BLOCK_OPEN_RE = new RegExp(`\\s+(<(?:${BLOCK_TAGS})(?:\\s|>|\\/))`, 'gi');
const BLOCK_CLOSE_RE = new RegExp(`(<\\/(?:${BLOCK_TAGS})>)\\s+`, 'gi');
const BLOCK_AFTER_OPEN_RE = new RegExp(`(<(?:${BLOCK_TAGS})(?:\\s[^>]*)?>)\\s+`, 'gi');
const BLOCK_BEFORE_CLOSE_RE = new RegExp(`\\s+(<\\/(?:${BLOCK_TAGS})>)`, 'gi');

function sha256Hex8(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);
}

export function minifyHtmlSafe(html = '') {
  const protectedBlocks = [];
  let out = String(html || '').replace(/<(textarea|pre)\b[^>]*>[\s\S]*?<\/\1>/gi, (match) => {
    const idx = protectedBlocks.length;
    protectedBlocks.push(match);
    return `\u0000PSPROT${idx}\u0000`;
  });
  out = out
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/[\r\n\t ]+/g, ' ')
    .replace(BLOCK_OPEN_RE, '$1')
    .replace(BLOCK_CLOSE_RE, '$1')
    .replace(BLOCK_AFTER_OPEN_RE, '$1')
    .replace(BLOCK_BEFORE_CLOSE_RE, '$1')
    .trim();
  for (let i = 0; i < protectedBlocks.length; i++) {
    out = out.replace(`\u0000PSPROT${i}\u0000`, protectedBlocks[i]);
  }
  return out;
}

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

function classifyChunkTier(fileName, inputPaths = [], { workerJsName, appJsName }) {
  if (fileName === workerJsName || fileName === appJsName) return 'S';
  if (inputPaths.some((p) => /assets[\\/]js[\\/]vendor[\\/]/i.test(p))) return 'V';
  if (inputPaths.some((p) => HOT_RENDERER_INPUT_RE.test(p))) return 'H';
  if (inputPaths.some((p) => SENSITIVE_INPUT_RE.test(p))) return 'S';
  return 'M';
}

function getObfuscationOptions({ level, tier, isWorker, domainLockList }) {
  const base = {
    target: 'browser-no-eval',
    ignoreImports: true,
    compact: true,
    identifierNamesGenerator: 'hexadecimal',
    renameGlobals: false,
    simplify: true,
    stringArray: true,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayCallsTransform: true,
    transformObjectKeys: false,
    numbersToExpressions: false,
    selfDefending: false,
    debugProtection: false,
    disableConsoleOutput: false,
    controlFlowFlattening: false,
    deadCodeInjection: false,
    unicodeEscapeSequence: false,
    domainLock: !isWorker && domainLockList.length > 0 ? domainLockList : []
  };

  if (tier === 'H') {
    return {
      ...base,
      stringArrayEncoding: ['base64'],
      stringArrayThreshold: 0.35,
      stringArrayWrappersCount: 1,
      stringArrayWrappersType: 'variable',
      splitStrings: false
    };
  }

  if (tier === 'S') {
    return {
      ...base,
      stringArrayEncoding: level === 'strong' ? ['rc4'] : ['base64'],
      stringArrayThreshold: level === 'strong' ? 0.95 : 0.75,
      stringArrayIndexShift: true,
      stringArrayWrappersType: 'function',
      stringArrayWrappersCount: level === 'strong' ? 2 : 1,
      stringArrayWrappersChainedCalls: level === 'strong',
      stringArrayWrappersParametersMaxCount: level === 'strong' ? 4 : 3,
      stringArrayCallsTransformThreshold: level === 'strong' ? 0.85 : 0.7,
      splitStrings: false
    };
  }

  return {
    ...base,
    stringArrayEncoding: level === 'strong' ? ['rc4'] : ['base64'],
    stringArrayThreshold: level === 'strong' ? 0.85 : 0.6,
    stringArrayIndexShift: true,
    stringArrayWrappersType: 'function',
    stringArrayWrappersCount: 1,
    stringArrayWrappersParametersMaxCount: 2,
    stringArrayCallsTransformThreshold: 0.6,
    splitStrings: false
  };
}

function parseCliArgs(argv = process.argv.slice(2)) {
  const opts = {};
  for (const arg of argv) {
    if (arg === '--no-obfuscate') opts.obfuscateLevel = 'none';
    else if (arg.startsWith('--level=')) opts.obfuscateLevel = arg.slice('--level='.length).trim().toLowerCase();
  }
  return opts;
}

export async function buildProd(opts = {}) {
  const startedAt = Date.now();
  const builtIso = new Date().toISOString();
  const finalDistDir = path.resolve(opts.distDir || path.join(ROOT, 'dist'));
  const distDir = `${finalDistDir}.__tmp__`;
  const bundleDir = path.join(distDir, 'assets', 'b');
  const fragmentsDir = path.join(distDir, 'fragments');
  const rawLevel = String(opts.obfuscateLevel ?? env.buildObfuscateLevel ?? 'standard').trim().toLowerCase();
  const obfuscateLevel = ['none', 'standard', 'strong'].includes(rawLevel) ? rawLevel : 'standard';
  const domainLockList = Array.isArray(opts.domainLock)
    ? opts.domainLock.filter(Boolean)
    : [...(env.buildDomainLock || [])];

  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const swVersionMatch = swSrc.match(/protein-synthesis-beta-(v\d+)/);
  const version = swVersionMatch ? swVersionMatch[1] : 'v146';

  const watermarkHex = crypto
    .createHmac('sha256', env.sessionSecret)
    .update(`${version}|${env.buildWatermarkId}|${builtIso.slice(0, 10)}`)
    .digest('hex')
    .slice(0, 16);

  // 1. Garantir vendor three.bundle.mjs atualizado (mtimeMs) e preparar build atômico em dist.__tmp__
  const vendorThreePath = path.join(ROOT, 'assets', 'js', 'vendor', 'three.bundle.mjs');
  const vendorInputs = [
    path.join(ROOT, 'scripts', 'build_vendor_three.mjs'),
    path.join(ROOT, 'node_modules', 'three', 'package.json')
  ];
  let needsVendorRebuild = !fs.existsSync(vendorThreePath);
  if (!needsVendorRebuild) {
    const outMtime = fs.statSync(vendorThreePath).mtimeMs;
    needsVendorRebuild = vendorInputs.some((p) => fs.existsSync(p) && fs.statSync(p).mtimeMs > outMtime);
  }
  if (needsVendorRebuild) {
    await buildVendorThree({ silent: Boolean(opts.silent) });
  }
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(bundleDir, { recursive: true });
  fs.mkdirSync(fragmentsDir, { recursive: true });

  try {

  const inMemoryBuffers = new Map();
  const bundleCodeByFile = new Map();

  // 2. Build do Web Worker bio_worker.js isolado com hash determinístico
  const workerRes = await esbuild.build({
    entryPoints: [path.join(ROOT, 'assets/js/beta/bio_worker.js')],
    bundle: true,
    splitting: false,
    format: 'esm',
    target: ['es2022'],
    minify: true,
    sourcemap: false,
    legalComments: 'none',
    drop: ['debugger'],
    write: false
  });
  const workerCode = workerRes.outputFiles[0].text;
  const workerHash = sha256Hex8(workerCode);
  const workerJsName = `w-${workerHash}.js`;
  bundleCodeByFile.set(workerJsName, workerCode);

  // 2b. Copiar vendor Three.js pré-bundlado como chunk externo imutável (Tier V, sem ofuscação)
  const threeCode = fs.readFileSync(vendorThreePath, 'utf8');
  if (FORBIDDEN_EVAL_RE.test(threeCode)) {
    throw new Error('[build] Código proibido pela CSP (eval/new Function) detectado no vendor three.');
  }
  const threeHash = sha256Hex8(threeCode);
  const vendorThreeJsName = `v-three-${threeHash}.js`;
  const vendorThreeOut = path.join(bundleDir, vendorThreeJsName);
  await esbuild.transform(threeCode, { loader: 'js', format: 'esm', target: 'es2022', sourcefile: vendorThreeJsName });
  const threeBuf = Buffer.from(threeCode, 'utf8');
  fs.writeFileSync(vendorThreeOut, threeBuf);
  inMemoryBuffers.set(vendorThreeOut, threeBuf);

  const externalizeVendorThreePlugin = {
    name: 'externalize-vendor-three',
    setup(build) {
      build.onResolve({ filter: /vendor[\\/]three\.bundle\.mjs$/ }, () => ({
        path: `./${vendorThreeJsName}`,
        external: true
      }));
    }
  };

  // 3. Build do App principal ESM com code-splitting + injeção do nome do worker + strip de PI do cofre
  const rewriteWorkerPlugin = {
    name: 'rewrite-bio-worker-url',
    setup(build) {
      build.onLoad({ filter: /assets[\\/]js[\\/]beta[\\/]bio\.js$/ }, (args) => {
        const src = fs.readFileSync(args.path, 'utf8');
        const contents = src.replace(/(['"`])\.\/bio_worker\.js\1/g, `'./${workerJsName}'`);
        return { contents, loader: 'js' };
      });
    }
  };

  const stripVaultDataPlugin = {
    name: 'strip-vault-static-ip',
    setup(build) {
      build.onLoad({ filter: /assets[\\/]js[\\/]beta[\\/]quiz_bank_static_core\.js$/ }, () => ({
        contents: 'export const STATIC_QUIZ_BANK_CORE = [];\n',
        loader: 'js'
      }));
      build.onLoad({ filter: /assets[\\/]js[\\/]beta[\\/]quiz_bank_static_clinical\.js$/ }, () => ({
        contents: 'export const STATIC_QUIZ_BANK_CLINICAL = [];\n',
        loader: 'js'
      }));
      build.onLoad({ filter: /assets[\\/]js[\\/]beta[\\/]pedagogy_engines\.js$/ }, (args) => {
        const raw = fs.readFileSync(args.path, 'utf8').replace(/\r\n/g, '\n');
        const step1 = raw.replace(/^export const BNCC_LESSON_PLANS = \{[\s\S]*?^\};/m, 'export const BNCC_LESSON_PLANS = {};');
        if (step1 === raw) throw new Error('[build] stripVaultDataPlugin falhou ao remover BNCC_LESSON_PLANS de pedagogy_engines.js');
        const contents = step1.replace(/^export const CLINICAL_CASE_TRAILS = \{[\s\S]*?^\};/m, 'export const CLINICAL_CASE_TRAILS = {};');
        if (contents === step1) throw new Error('[build] stripVaultDataPlugin falhou ao remover CLINICAL_CASE_TRAILS de pedagogy_engines.js');
        if (/\brationale:\s*'[^']{20,}'/.test(contents) || !contents.includes('export const BNCC_LESSON_PLANS = {};') || !contents.includes('export const CLINICAL_CASE_TRAILS = {};')) {
          throw new Error('[build] Vazamento potencial de PI detectado após stripVaultDataPlugin em pedagogy_engines.js');
        }
        return { contents, loader: 'js' };
      });
    }
  };

  const appRes = await esbuild.build({
    entryPoints: [path.join(ROOT, 'assets/js/beta/app.js')],
    bundle: true,
    splitting: true,
    format: 'esm',
    target: ['es2022'],
    minify: true,
    sourcemap: false,
    treeShaking: true,
    legalComments: 'none',
    drop: ['debugger'],
    outdir: bundleDir,
    entryNames: 'app.[hash]',
    chunkNames: 'c-[hash]',
    metafile: true,
    write: false,
    plugins: [rewriteWorkerPlugin, externalizeVendorThreePlugin, stripVaultDataPlugin]
  });

  for (const outFile of appRes.outputFiles || []) {
    const baseName = path.basename(outFile.path);
    if (baseName.endsWith('.js')) {
      bundleCodeByFile.set(baseName, outFile.text);
    }
  }

  const inputsByFile = new Map();
  for (const [outPath, meta] of Object.entries(appRes.metafile.outputs)) {
    const baseName = path.basename(outPath);
    if (baseName.endsWith('.js')) {
      inputsByFile.set(baseName, Object.keys(meta.inputs || {}));
    }
  }

  const jsOutputs = [...inputsByFile.keys()];
  const appJsName = jsOutputs.find((f) => /^app\.[A-Za-z0-9_-]+\.js$/.test(f));
  if (!appJsName) throw new Error('[build] Falha ao localizar bundle principal app.[hash].js');
  const chunkJsNames = jsOutputs.filter((f) => f !== appJsName).sort();

  // Injetar marca d'água criptográfica de autoria no bundle de entrada em memória antes da ofuscação RC4
  const appEntrySrc = bundleCodeByFile.get(appJsName);
  if (typeof appEntrySrc !== 'string') throw new Error(`[build] Conteúdo ausente em memória para ${appJsName}`);
  bundleCodeByFile.set(appJsName, `${appEntrySrc}\nglobalThis[Symbol.for("ps.build.wm")]="${watermarkHex}";`);

  // 4. Ofuscação seletiva em 3 tiers + Tier V (vendor WebGL sem ofuscação, 60 fps garantidos), 100% em memória antes de gravar uma única vez
  const tierCounts = { H: 0, M: 0, S: 0, V: 1 };
  const allBundleJs = [workerJsName, appJsName, ...chunkJsNames];
  for (const fileName of allBundleJs) {
    const fullPath = path.join(bundleDir, fileName);
    let code = bundleCodeByFile.get(fileName);
    if (typeof code !== 'string') throw new Error(`[build] Bundle ausente em memória: ${fileName}`);
    const isWorker = fileName === workerJsName;
    const tier = classifyChunkTier(fileName, inputsByFile.get(fileName) || [], { workerJsName, appJsName });
    tierCounts[tier] += 1;

    if (obfuscateLevel !== 'none' && tier !== 'V') {
      const obfOpts = getObfuscationOptions({
        level: obfuscateLevel,
        tier,
        isWorker,
        domainLockList
      });
      code = JavaScriptObfuscator.obfuscate(code, obfOpts).getObfuscatedCode();
    }

    if (FORBIDDEN_EVAL_RE.test(code)) {
      throw new Error(`[build] Código proibido pela CSP (eval/new Function) detectado em ${fileName}`);
    }
    await esbuild.transform(code, { loader: 'js', format: 'esm', target: 'es2022', sourcefile: fileName });
    const outBuf = Buffer.from(code, 'utf8');
    fs.writeFileSync(fullPath, outBuf);
    inMemoryBuffers.set(fullPath, outBuf);
  }

  // 5. Bundling e minificação CSS
  const cssResolvePlugin = {
    name: 'resolve-root-css-imports',
    setup(build) {
      build.onResolve({ filter: /^\/assets\/style\/beta\// }, (args) => ({
        path: path.join(ROOT, args.path.slice(1))
      }));
      build.onResolve({ filter: /^\/assets\/(?:fonts|images)\// }, (args) => ({
        path: args.path,
        external: true
      }));
    }
  };

  const betaCssRes = await esbuild.build({
    entryPoints: [path.join(ROOT, 'assets/style/beta.css')],
    bundle: true,
    minify: true,
    sourcemap: false,
    legalComments: 'none',
    outdir: bundleDir,
    entryNames: 'beta.[hash]',
    metafile: true,
    write: false,
    plugins: [cssResolvePlugin]
  });
  for (const outFile of betaCssRes.outputFiles || []) {
    const buf = Buffer.from(outFile.contents);
    fs.writeFileSync(outFile.path, buf);
    inMemoryBuffers.set(outFile.path, buf);
  }
  const betaCssName = Object.keys(betaCssRes.metafile.outputs)
    .map((p) => path.basename(p))
    .find((f) => /^beta\.[A-Za-z0-9_-]+\.css$/.test(f));
  if (!betaCssName) throw new Error('[build] Falha ao localizar beta.[hash].css');

  const fontsCssRes = await esbuild.build({
    entryPoints: [path.join(ROOT, 'assets/style/fonts.css')],
    bundle: true,
    minify: true,
    sourcemap: false,
    legalComments: 'none',
    outdir: bundleDir,
    entryNames: 'fonts.[hash]',
    metafile: true,
    write: false,
    plugins: [cssResolvePlugin]
  });
  for (const outFile of fontsCssRes.outputFiles || []) {
    const buf = Buffer.from(outFile.contents);
    fs.writeFileSync(outFile.path, buf);
    inMemoryBuffers.set(outFile.path, buf);
  }
  const fontsCssName = Object.keys(fontsCssRes.metafile.outputs)
    .map((p) => path.basename(p))
    .find((f) => /^fonts\.[A-Za-z0-9_-]+\.css$/.test(f));
  if (!fontsCssName) throw new Error('[build] Falha ao localizar fonts.[hash].css');

  // 5b. Minificar os 8 CSS lazy preservando seus caminhos /assets/style/beta/*.css para ensureStylesheet()
  const LAZY_BETA_CSS = [
    'studios_core.css',
    'studios.css',
    'labs.css',
    'labs_research.css',
    'atlas_eval.css',
    'eval_pedagogy.css',
    'guides.css',
    'three_view_mode.css'
  ];
  const distLazyCssDir = path.join(distDir, 'assets/style/beta');
  fs.mkdirSync(distLazyCssDir, { recursive: true });
  const distLazyCssAssets = [];
  for (const cssName of LAZY_BETA_CSS) {
    const srcCss = path.join(ROOT, 'assets/style/beta', cssName);
    if (!fs.existsSync(srcCss)) continue;
    const raw = fs.readFileSync(srcCss, 'utf8');
    const tr = await esbuild.transform(raw, { loader: 'css', minify: true, legalComments: 'none' });
    fs.writeFileSync(path.join(distLazyCssDir, cssName), tr.code, 'utf8');
    distLazyCssAssets.push(`./assets/style/beta/${cssName}`);
  }

  // 5c. Bundling do theme_boot.js síncrono (0 FOUC, IIFE CSP 'self')
  const bootJsRes = await esbuild.build({
    entryPoints: [path.join(ROOT, 'assets/js/beta/core/theme_boot.js')],
    bundle: false,
    minify: true,
    format: 'iife',
    target: 'es2020',
    legalComments: 'none',
    outdir: bundleDir,
    entryNames: 'boot.[hash]',
    metafile: true,
    write: false
  });
  for (const outFile of bootJsRes.outputFiles || []) {
    const buf = Buffer.from(outFile.contents);
    fs.writeFileSync(outFile.path, buf);
    inMemoryBuffers.set(outFile.path, buf);
  }
  const bootJsName = Object.keys(bootJsRes.metafile.outputs)
    .map((p) => path.basename(p))
    .find((f) => /^boot\.[A-Za-z0-9_-]+\.js$/.test(f));
  if (!bootJsName) throw new Error('[build] Falha ao localizar boot.[hash].js');

  // 6. Extrair os 17 <template data-lazy-tpl> para dist/fragments/ e minificar dist/beta.html
  let betaHtml = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  betaHtml = betaHtml.replace(/^\s*<link\s+rel="preload"\s+as="style"\s+href="\/assets\/style\/beta\/[^"]+">\r?\n?/gm, '');
  betaHtml = betaHtml.replace('href="/assets/style/fonts.css"', `href="/assets/b/${fontsCssName}"`);
  betaHtml = betaHtml.replace('href="/assets/style/beta.css"', `href="/assets/b/${betaCssName}"`);
  betaHtml = betaHtml.replace('src="/assets/js/beta/core/theme_boot.js"', `src="/assets/b/${bootJsName}"`);
  betaHtml = betaHtml.replace('src="/assets/js/beta/app.js"', `src="/assets/b/${appJsName}"`);

  const fragmentIds = [];
  const fragmentPack = {};
  betaHtml = betaHtml.replace(/<template\s+data-lazy-tpl>([\s\S]*?)<\/template>/g, (_, inner) => {
    const minInner = minifyHtmlSafe(inner);
    const fragId = `f-${sha256Hex8(minInner)}`;
    fs.writeFileSync(path.join(fragmentsDir, `${fragId}.html`), minInner, 'utf8');
    fragmentIds.push(fragId);
    fragmentPack[fragId] = minInner;
    return `<template data-lazy-tpl="${fragId}"></template>`;
  });
  fs.writeFileSync(path.join(fragmentsDir, 'pack.json'), JSON.stringify({ version, fragments: fragmentPack }), 'utf8');
  const minBetaHtml = minifyHtmlSafe(betaHtml);
  fs.writeFileSync(path.join(distDir, 'beta.html'), minBetaHtml, 'utf8');

  // 7. Copiar fontes, imagens, i18n, manifest.json (minificado) e cópia minificada somente em dist/ do /classic
  copyDirRecursive(path.join(ROOT, 'assets/fonts'), path.join(distDir, 'assets/fonts'));
  copyDirRecursive(path.join(ROOT, 'assets/images'), path.join(distDir, 'assets/images'));
  copyDirRecursive(path.join(ROOT, 'assets/i18n'), path.join(distDir, 'assets/i18n'));

  const manifestObj = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  fs.writeFileSync(path.join(distDir, 'manifest.json'), JSON.stringify(manifestObj), 'utf8');

  if (fs.existsSync(path.join(ROOT, 'index.html'))) {
    const rawClassicHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    fs.writeFileSync(path.join(distDir, 'index.html'), minifyHtmlSafe(rawClassicHtml), 'utf8');
  }
  const classicStyleDir = path.join(distDir, 'assets/style');
  fs.mkdirSync(classicStyleDir, { recursive: true });
  for (const cssFile of ['app.css', 'pages.css', 'fixed-elements.css']) {
    const srcCss = path.join(ROOT, 'assets/style', cssFile);
    if (!fs.existsSync(srcCss)) continue;
    const raw = fs.readFileSync(srcCss, 'utf8');
    try {
      const tr = await esbuild.transform(raw, { loader: 'css', minify: true, legalComments: 'none' });
      fs.writeFileSync(path.join(classicStyleDir, cssFile), tr.code, 'utf8');
    } catch {
      fs.writeFileSync(path.join(classicStyleDir, cssFile), raw, 'utf8');
    }
  }
  const classicJsSrcDir = path.join(ROOT, 'assets/js');
  const classicJsDestDir = path.join(distDir, 'assets/js');
  fs.mkdirSync(classicJsDestDir, { recursive: true });
  for (const entry of fs.readdirSync(classicJsSrcDir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.js')) {
      const raw = fs.readFileSync(path.join(classicJsSrcDir, entry.name), 'utf8');
      try {
        const tr = await esbuild.transform(raw, { loader: 'js', minify: true, legalComments: 'none' });
        fs.writeFileSync(path.join(classicJsDestDir, entry.name), tr.code, 'utf8');
      } catch {
        fs.writeFileSync(path.join(classicJsDestDir, entry.name), raw, 'utf8');
      }
    }
  }

  // 8. Gerar dist/sw.js minificado/ofuscado SEM expor o catálogo dos 37 chunks lazy
  const coreFontFiles = [
    './assets/fonts/ibm-plex-mono-400-latin.woff2',
    './assets/fonts/ibm-plex-mono-600-latin.woff2',
    './assets/fonts/ibm-plex-mono-700-latin.woff2',
    './assets/fonts/ibm-plex-serif-700-latin.woff2',
    './assets/fonts/inter-400-latin.woff2'
  ];
  const coreFontSet = new Set(coreFontFiles);
  const allFontFiles = fs.readdirSync(path.join(distDir, 'assets/fonts'))
    .filter((f) => f.endsWith('.woff2'))
    .sort()
    .map((f) => `./assets/fonts/${f}`);
  const lazyFontFiles = allFontFiles.filter((f) => !coreFontSet.has(f));

  const distCoreAssets = [
    './',
    './manifest.json',
    `./assets/b/${fontsCssName}`,
    `./assets/b/${betaCssName}`,
    `./assets/b/${bootJsName}`,
    `./assets/b/${appJsName}`,
    `./assets/b/${workerJsName}`,
    ...coreFontFiles,
    './assets/images/icon-beta.png',
    './assets/images/icon-192.png'
  ];
  const distLazyManifestAssets = [
    `./assets/b/${vendorThreeJsName}`,
    ...chunkJsNames.map((f) => `./assets/b/${f}`),
    ...distLazyCssAssets,
    ...lazyFontFiles,
    './assets/images/icon-512.png'
  ];

  const formatArray = (arr) => arr.map((item) => `  '${item}'`).join(',\n');
  const swStep1 = swSrc.replace(/const\s+BETA_CORE_ASSETS\s*=\s*\[[\s\S]*?\];/, `const BETA_CORE_ASSETS = [\n${formatArray(distCoreAssets)}\n];`);
  if (swStep1 === swSrc) throw new Error('[build] Falha ao reescrever BETA_CORE_ASSETS em dist/sw.js');
  let distSw = swStep1.replace(/const\s+BETA_LAZY_ASSETS\s*=\s*\[[\s\S]*?\];/, 'const BETA_LAZY_ASSETS = [];');
  if (distSw === swStep1) throw new Error('[build] Falha ao reescrever BETA_LAZY_ASSETS em dist/sw.js');

  const swMin = await esbuild.transform(distSw, { loader: 'js', minify: true, legalComments: 'none', target: 'es2022' });
  distSw = swMin.code;
  if (obfuscateLevel !== 'none') {
    distSw = JavaScriptObfuscator.obfuscate(distSw, getObfuscationOptions({
      level: obfuscateLevel,
      tier: 'M',
      isWorker: true,
      domainLockList: []
    })).getObfuscatedCode();
  }
  if (FORBIDDEN_EVAL_RE.test(distSw)) {
    throw new Error('[build] Código proibido pela CSP (eval/new Function) detectado em dist/sw.js');
  }
  await esbuild.transform(distSw, { loader: 'js', format: 'esm', target: 'es2022', sourcefile: 'sw.js' });
  const swOutPath = path.join(distDir, 'sw.js');
  const swBuf = Buffer.from(distSw, 'utf8');
  fs.writeFileSync(swOutPath, swBuf);
  inMemoryBuffers.set(swOutPath, swBuf);

  // 9. Pré-compressão estática paralela (.br qualidade 11 e .gz nível 9)
  let rawTotal = 0;
  let brTotal = 0;
  let gzTotal = 0;
  let precompressedCount = 0;

  const compressibleFiles = walkFiles(distDir).filter((p) => COMPRESSIBLE_EXT_RE.test(p));
  const poolConc = Math.max(2, Math.min(8, os.availableParallelism?.() || os.cpus()?.length || 4));
  await runPool(compressibleFiles, poolConc, async (fullPath) => {
    const raw = inMemoryBuffers.get(fullPath) ?? fs.readFileSync(fullPath);
    rawTotal += raw.length;
    if (raw.length < 512) {
      brTotal += raw.length;
      gzTotal += raw.length;
      return;
    }
    const [br, gz] = await Promise.all([
      brotliCompressAsync(raw, {
        params: {
          [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
          [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT
        }
      }),
      gzipAsync(raw, { level: 9 })
    ]);
    if (br.length < raw.length) {
      fs.writeFileSync(`${fullPath}.br`, br);
      brTotal += br.length;
      precompressedCount += 1;
    } else {
      brTotal += raw.length;
    }
    if (gz.length < raw.length) {
      fs.writeFileSync(`${fullPath}.gz`, gz);
      gzTotal += gz.length;
    } else {
      gzTotal += raw.length;
    }
  });

  // 10. Manifesto interno de build (bloqueado via HTTP pelo security.js)
  const manifest = {
    version,
    builtAt: builtIso,
    obfuscateLevel,
    domainLockCount: domainLockList.length,
    watermarkHex,
    tierCounts,
    entry: {
      appJs: appJsName,
      workerJs: workerJsName,
      vendorThreeJs: vendorThreeJsName,
      betaCss: betaCssName,
      fontsCss: fontsCssName
    },
    chunks: chunkJsNames,
    fragments: fragmentIds,
    lazyAssets: distLazyManifestAssets,
    totals: {
      rawBytes: rawTotal,
      brBytes: brTotal,
      gzBytes: gzTotal,
      betaHtmlRawBytes: Buffer.byteLength(minBetaHtml, 'utf8'),
      precompressedFiles: precompressedCount
    },
    durationMs: Date.now() - startedAt
  };
  fs.writeFileSync(path.join(distDir, 'build-manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  // Swap atômico dist.__tmp__ -> dist/ somente após 100% das validações
  fs.rmSync(finalDistDir, { recursive: true, force: true });
  fs.renameSync(distDir, finalDistDir);

  if (!opts.silent) {
    console.log(
      `[build OK] ${version} (${obfuscateLevel}) em ${manifest.durationMs}ms | ` +
      `html: ${(manifest.totals.betaHtmlRawBytes / 1024).toFixed(1)} KB | frags: ${fragmentIds.length} | ` +
      `tiers H/M/S: ${tierCounts.H}/${tierCounts.M}/${tierCounts.S} | br: ${(brTotal / 1024).toFixed(1)} KB`
    );
  }
  return manifest;
  } catch (err) {
    fs.rmSync(distDir, { recursive: true, force: true });
    throw err;
  }
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isEntrypoint) {
  buildProd(parseCliArgs()).catch((err) => {
    console.error('[build FAIL]', err?.message || err);
    process.exit(1);
  });
}
