/**
 * scripts/build_prod.mjs
 * Pipeline de build de produção (dist/) para ProteinSynthesis 3.0:
 * - Bundling ESM com code-splitting (esbuild) + Web Worker isolado com hash
 * - Minificação, mangling, tree-shaking e zero sourcemaps
 * - Ofuscação seletiva CSP-safe (browser-no-eval, zero eval/Function, 60 fps nos renderers SVG)
 * - Bundling/minificação CSS com resolução de @import/@layer
 * - Pré-compressão estática Brotli (q=11) e Gzip (level=9)
 * - Geração de dist/beta.html, dist/sw.js e dist/build-manifest.json
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import JavaScriptObfuscator from 'javascript-obfuscator';
import { env } from '../src/server/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const COMPRESSIBLE_EXT_RE = /\.(?:js|css|html|json|svg)$/i;
const FORBIDDEN_EVAL_RE = /\beval\s*\(|\bnew\s+Function\s*\(/;

function sha256Hex8(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);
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

function getObfuscationOptions({ level, isHotRenderer, isWorker, domainLockList }) {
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

  if (isHotRenderer) {
    return {
      ...base,
      stringArrayEncoding: ['base64'],
      stringArrayThreshold: 0.4,
      stringArrayWrappersCount: 1,
      splitStrings: false
    };
  }

  if (level === 'strong') {
    return {
      ...base,
      stringArrayEncoding: ['rc4'],
      stringArrayThreshold: 0.9,
      stringArrayWrappersCount: 2,
      splitStrings: true,
      splitStringsChunkLength: 10
    };
  }

  return {
    ...base,
    stringArrayEncoding: ['rc4'],
    stringArrayThreshold: 0.75,
    stringArrayWrappersCount: 2,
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
  const distDir = path.resolve(opts.distDir || path.join(ROOT, 'dist'));
  const bundleDir = path.join(distDir, 'assets', 'b');
  const rawLevel = String(opts.obfuscateLevel ?? env.buildObfuscateLevel ?? 'standard').trim().toLowerCase();
  const obfuscateLevel = ['none', 'standard', 'strong'].includes(rawLevel) ? rawLevel : 'standard';
  const domainLockList = Array.isArray(opts.domainLock)
    ? opts.domainLock.filter(Boolean)
    : [...(env.buildDomainLock || [])];

  // 1. Limpar e recriar dist/
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(bundleDir, { recursive: true });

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
  fs.writeFileSync(path.join(bundleDir, workerJsName), workerCode, 'utf8');

  // 3. Build do App principal ESM com code-splitting + injeção do nome do worker em memória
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
    plugins: [rewriteWorkerPlugin]
  });

  const jsOutputs = Object.keys(appRes.metafile.outputs)
    .map((p) => path.basename(p))
    .filter((f) => f.endsWith('.js'));
  const appJsName = jsOutputs.find((f) => /^app\.[A-Za-z0-9_-]+\.js$/.test(f));
  if (!appJsName) throw new Error('[build] Falha ao localizar bundle principal app.[hash].js');
  const chunkJsNames = jsOutputs.filter((f) => f !== appJsName).sort();

  // 4. Ofuscação seletiva CSP-safe (preservando 60 fps nos renderers SVG e zero eval/Function)
  const allBundleJs = [workerJsName, appJsName, ...chunkJsNames];
  for (const fileName of allBundleJs) {
    const fullPath = path.join(bundleDir, fileName);
    let code = fs.readFileSync(fullPath, 'utf8');
    if (obfuscateLevel !== 'none') {
      const isWorker = fileName === workerJsName;
      const isHotRenderer = !isWorker && fileName !== appJsName && (
        code.includes('requestAnimationFrame') ||
        (code.length > 60_000 && code.includes('viewBox'))
      );
      const obfOpts = getObfuscationOptions({
        level: obfuscateLevel,
        isHotRenderer,
        isWorker,
        domainLockList
      });
      code = JavaScriptObfuscator.obfuscate(code, obfOpts).getObfuscatedCode();
      fs.writeFileSync(fullPath, code, 'utf8');
    }

    if (FORBIDDEN_EVAL_RE.test(code)) {
      throw new Error(`[build] Código proibido pela CSP (eval/new Function) detectado em ${fileName}`);
    }
    // Validação sintática ESM nativa do Node 24
    execFileSync(process.execPath, ['--check', fullPath], { stdio: 'pipe' });
  }

  // 5. Bundling e minificação CSS (resolvendo @import root-relative /assets/style/beta/*)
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
    plugins: [cssResolvePlugin]
  });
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
    plugins: [cssResolvePlugin]
  });
  const fontsCssName = Object.keys(fontsCssRes.metafile.outputs)
    .map((p) => path.basename(p))
    .find((f) => /^fonts\.[A-Za-z0-9_-]+\.css$/.test(f));
  if (!fontsCssName) throw new Error('[build] Falha ao localizar fonts.[hash].css');

  // 6. Gerar dist/beta.html apontando exclusivamente para assets compilados com hash
  let betaHtml = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  betaHtml = betaHtml.replace(/^\s*<link\s+rel="preload"\s+as="style"\s+href="\/assets\/style\/beta\/[^"]+">\r?\n?/gm, '');
  betaHtml = betaHtml.replace('href="/assets/style/fonts.css"', `href="/assets/b/${fontsCssName}"`);
  betaHtml = betaHtml.replace('href="/assets/style/beta.css"', `href="/assets/b/${betaCssName}"`);
  betaHtml = betaHtml.replace('src="/assets/js/beta/app.js"', `src="/assets/b/${appJsName}"`);
  fs.writeFileSync(path.join(distDir, 'beta.html'), betaHtml, 'utf8');

  // 7. Copiar fontes, imagens, manifest.json (minificado) e cópia somente-leitura do /classic
  copyDirRecursive(path.join(ROOT, 'assets/fonts'), path.join(distDir, 'assets/fonts'));
  copyDirRecursive(path.join(ROOT, 'assets/images'), path.join(distDir, 'assets/images'));

  const manifestObj = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  fs.writeFileSync(path.join(distDir, 'manifest.json'), JSON.stringify(manifestObj), 'utf8');

  if (fs.existsSync(path.join(ROOT, 'index.html'))) {
    fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(distDir, 'index.html'));
  }
  const classicStyleDir = path.join(distDir, 'assets/style');
  fs.mkdirSync(classicStyleDir, { recursive: true });
  for (const cssFile of ['app.css', 'pages.css', 'fixed-elements.css']) {
    const srcCss = path.join(ROOT, 'assets/style', cssFile);
    if (fs.existsSync(srcCss)) fs.copyFileSync(srcCss, path.join(classicStyleDir, cssFile));
  }
  const classicJsSrcDir = path.join(ROOT, 'assets/js');
  const classicJsDestDir = path.join(distDir, 'assets/js');
  fs.mkdirSync(classicJsDestDir, { recursive: true });
  for (const entry of fs.readdirSync(classicJsSrcDir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.js')) {
      fs.copyFileSync(path.join(classicJsSrcDir, entry.name), path.join(classicJsDestDir, entry.name));
    }
  }

  // 8. Gerar dist/sw.js adaptado aos chunks compilados com hash
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const swVersionMatch = swSrc.match(/protein-synthesis-beta-(v\d+)/);
  const version = swVersionMatch ? swVersionMatch[1] : 'v132';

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
    `./assets/b/${appJsName}`,
    `./assets/b/${workerJsName}`,
    ...coreFontFiles,
    './assets/images/icon-beta.png',
    './assets/images/icon-192.png'
  ];
  const distLazyAssets = [
    ...chunkJsNames.map((f) => `./assets/b/${f}`),
    ...lazyFontFiles,
    './assets/images/icon-512.png'
  ];

  const formatArray = (arr) => arr.map((item) => `  '${item}'`).join(',\n');
  let distSw = swSrc
    .replace(/const\s+BETA_CORE_ASSETS\s*=\s*\[[\s\S]*?\];/, `const BETA_CORE_ASSETS = [\n${formatArray(distCoreAssets)}\n];`)
    .replace(/const\s+BETA_LAZY_ASSETS\s*=\s*\[[\s\S]*?\];/, `const BETA_LAZY_ASSETS = [\n${formatArray(distLazyAssets)}\n];`);
  fs.writeFileSync(path.join(distDir, 'sw.js'), distSw, 'utf8');
  execFileSync(process.execPath, ['--check', path.join(distDir, 'sw.js')], { stdio: 'pipe' });

  // 9. Pré-compressão estática (.br qualidade 11 e .gz nível 9)
  let rawTotal = 0;
  let brTotal = 0;
  let gzTotal = 0;
  let precompressedCount = 0;

  for (const fullPath of walkFiles(distDir)) {
    if (!COMPRESSIBLE_EXT_RE.test(fullPath)) continue;
    const raw = fs.readFileSync(fullPath);
    rawTotal += raw.length;
    if (raw.length < 512) {
      brTotal += raw.length;
      gzTotal += raw.length;
      continue;
    }
    const br = zlib.brotliCompressSync(raw, {
      params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
        [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT
      }
    });
    const gz = zlib.gzipSync(raw, { level: 9 });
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
  }

  // 10. Manifesto interno de build (bloqueado via HTTP pelo security.js)
  const manifest = {
    version,
    builtAt: new Date().toISOString(),
    obfuscateLevel,
    domainLockCount: domainLockList.length,
    entry: {
      appJs: appJsName,
      workerJs: workerJsName,
      betaCss: betaCssName,
      fontsCss: fontsCssName
    },
    chunks: chunkJsNames,
    totals: {
      rawBytes: rawTotal,
      brBytes: brTotal,
      gzBytes: gzTotal,
      precompressedFiles: precompressedCount
    },
    durationMs: Date.now() - startedAt
  };
  fs.writeFileSync(path.join(distDir, 'build-manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  if (!opts.silent) {
    console.log(
      `[build OK] ${version} (${obfuscateLevel}) em ${manifest.durationMs}ms | ` +
      `chunks: ${chunkJsNames.length} | raw: ${(rawTotal / 1024).toFixed(1)} KB | ` +
      `br: ${(brTotal / 1024).toFixed(1)} KB | gz: ${(gzTotal / 1024).toFixed(1)} KB`
    );
  }
  return manifest;
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isEntrypoint) {
  buildProd(parseCliArgs()).catch((err) => {
    console.error('[build FAIL]', err?.message || err);
    process.exit(1);
  });
}
