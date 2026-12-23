import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const errors = [];

function collectJsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectJsFiles(full, out);
    else if (/\.(js|mjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const jsFiles = [
  path.join(ROOT, 'server.js'),
  path.join(ROOT, 'sw.js'),
  ...collectJsFiles(path.join(ROOT, 'src')),
  ...collectJsFiles(path.join(ROOT, 'assets/js/beta')),
  ...collectJsFiles(path.join(ROOT, 'assets/js/shared')),
  ...collectJsFiles(path.join(ROOT, 'scripts')),
  ...collectJsFiles(path.join(ROOT, 'tests/unit'))
];

for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    errors.push(`Syntax check failed in ${path.relative(ROOT, file)}: ${err.stderr?.toString() || err.message}`);
  }
}

// Beta HTML static discipline checks
const betaHtml = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
const inlineStyleCount = (betaHtml.match(/\sstyle="/g) || []).length;
if (inlineStyleCount > 0) {
  errors.push(`beta.html still contains ${inlineStyleCount} inline style="..." attributes (expected 0).`);
}

const cdnMatches = betaHtml.match(/(https?:\/\/)?(fonts\.googleapis|fonts\.gstatic|use\.fontawesome|cdn\.jsdelivr|unpkg\.com|cdnjs\.)/gi) || [];
if (cdnMatches.length > 0) {
  errors.push(`beta.html references external CDNs: ${cdnMatches.join(', ')}`);
}

const lazyTplCount = (betaHtml.match(/<template\s+data-lazy-tpl>/g) || []).length;
if (lazyTplCount < 8) {
  errors.push(`beta.html expected at least 8 <template data-lazy-tpl> wrappers, found ${lazyTplCount}.`);
}

// Icons zero-MutationObserver check
const iconsJs = fs.readFileSync(path.join(ROOT, 'assets/js/beta/icons.js'), 'utf8');
if (iconsJs.includes('MutationObserver')) {
  errors.push('assets/js/beta/icons.js must not use a global MutationObserver.');
}

// Service Worker precache manifest existence + byte budget check
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const matchBlock = swJs.match(/const\s+BETA_CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
if (!matchBlock) {
  errors.push('sw.js missing BETA_CORE_ASSETS array.');
} else {
  const entries = [...matchBlock[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  let totalBytes = 0;
  for (const rel of entries) {
    const cleanRel = rel === './' ? 'beta.html' : rel.replace(/^\.\//, '');
    const full = path.join(ROOT, cleanRel);
    if (!fs.existsSync(full)) {
      errors.push(`sw.js precache asset not found on disk: ${rel}`);
    } else {
      totalBytes += fs.statSync(full).size;
    }
  }
  const MAX_PRECACHE_BYTES = 1_050_000;
  if (totalBytes > MAX_PRECACHE_BYTES) {
    errors.push(`sw.js BETA_CORE_ASSETS raw size is ${totalBytes} bytes (budget <= ${MAX_PRECACHE_BYTES} bytes).`);
  }
  const lazyBlock = swJs.match(/const\s+BETA_LAZY_ASSETS\s*=\s*\[([\s\S]*?)\];/);
  if (!lazyBlock) {
    errors.push('sw.js missing BETA_LAZY_ASSETS array.');
  } else {
    const lazyEntries = [...lazyBlock[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
    for (const rel of lazyEntries) {
      const full = path.join(ROOT, rel.replace(/^\.\//, ''));
      if (!fs.existsSync(full)) {
        errors.push(`sw.js lazy asset not found on disk: ${rel}`);
      }
    }
    const allSwAssets = new Set([...entries, ...lazyEntries].map((u) => u.replace(/^\.\//, '')));
    const betaJsFiles = collectJsFiles(path.join(ROOT, 'assets/js/beta'));
    for (const f of betaJsFiles) {
      const rel = path.relative(ROOT, f).replace(/\\/g, '/');
      if (!allSwAssets.has(rel)) {
        errors.push(`JS module under assets/js/beta/ missing from sw.js: ${rel}`);
      }
      const lineCount = fs.readFileSync(f, 'utf8').split(/\r?\n/).length;
      if (lineCount >= 1250) {
        errors.push(`JS module exceeds 1,250-line budget (${lineCount} lines): ${rel}`);
      }
    }
    const cssDir = path.join(ROOT, 'assets/style/beta');
    if (fs.existsSync(cssDir)) {
      for (const entry of fs.readdirSync(cssDir, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.css') || entry.name === 'tokens.css') continue;
        const full = path.join(cssDir, entry.name);
        const lineCount = fs.readFileSync(full, 'utf8').split(/\r?\n/).length;
        if (lineCount >= 800) {
          errors.push(`CSS module exceeds 800-line budget (${lineCount} lines): assets/style/beta/${entry.name}`);
        }
      }
    }
  }
  const iconDefs = new Set([...iconsJs.matchAll(/^\s*'?([a-z0-9-]+)'?\s*:/gm)].map(m => m[1]));
  const iconSkip = new Set(['fw', 'spin', 'pulse', 'xs', 'sm', 'lg', '2x']);
  const iconTargets = [path.join(ROOT, 'beta.html'), ...collectJsFiles(path.join(ROOT, 'assets/js/beta'))];
  for (const f of iconTargets) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/\bfa-([a-z][a-z0-9-]*)\b/g)) {
      const name = m[1];
      if (!iconSkip.has(name) && !iconDefs.has(name)) {
        errors.push(`Missing icon "${name}" in assets/js/beta/icons.js (referenced in ${path.relative(ROOT, f)})`);
      }
    }
  }
  console.log(`[check] JS files verified: ${jsFiles.length}`);
  console.log(`[check] beta.html inline styles: ${inlineStyleCount} | lazy templates: ${lazyTplCount} | CDN refs: ${cdnMatches.length}`);
  console.log(`[check] sw.js precache entries: ${entries.length} | raw size: ${(totalBytes / 1024).toFixed(1)} KB`);
}

if (errors.length) {
  for (const e of errors) console.error(`[check FAIL] ${e}`);
  process.exit(1);
}
console.log('[check OK] All static engineering gates passed.');
