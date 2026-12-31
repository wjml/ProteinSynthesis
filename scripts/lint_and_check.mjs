import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { transform } from 'esbuild';
import {
  countLines,
  detectSwVersion,
  parseIndexTopVersion,
  parseProjectStateVersion
} from './lib/context_utils.mjs';

const execFileAsync = promisify(execFile);
const ROOT = process.cwd();
const USE_V8 = process.argv.includes('--v8');
const errors = [];
const budgetWarnings = [];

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
  ...collectJsFiles(path.join(ROOT, 'tests/unit')),
  ...collectJsFiles(path.join(ROOT, 'tests/specs'))
];

// Single-read cache for all JS/MJS sources
const srcMap = new Map();
for (const file of jsFiles) {
  srcMap.set(file, fs.readFileSync(file, 'utf8'));
}

async function runPool(items, concurrency, worker) {
  let idx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const cur = items[idx++];
      await worker(cur);
    }
  });
  await Promise.all(runners);
}

const cpus = typeof os.availableParallelism === 'function' ? os.availableParallelism() : (os.cpus()?.length || 4);
const syntaxConcurrency = USE_V8 ? Math.max(2, cpus) : Math.min(16, Math.max(4, cpus * 2));

await runPool(jsFiles, syntaxConcurrency, async (file) => {
  const rel = path.relative(ROOT, file);
  if (USE_V8) {
    try {
      await execFileAsync(process.execPath, ['--check', file]);
    } catch (err) {
      errors.push(`Syntax check failed in ${rel}: ${err.stderr?.toString() || err.message}`);
    }
    return;
  }
  try {
    await transform(srcMap.get(file), {
      loader: 'js',
      sourcefile: rel,
      format: 'esm',
      target: 'es2022'
    });
  } catch (err) {
    errors.push(`Syntax check failed in ${rel}: ${err.message}`);
  }
});

// Beta HTML static discipline checks
const betaHtml = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
const inlineStyleCount = (betaHtml.match(/\sstyle\s*=\s*["']/gi) || []).length;
if (inlineStyleCount > 0) {
  errors.push(`beta.html still contains ${inlineStyleCount} inline style="..." attributes (expected 0).`);
}
const inlineStyleTagCount = (betaHtml.match(/<style\b/gi) || []).length;
if (inlineStyleTagCount > 0) {
  errors.push(`beta.html contains ${inlineStyleTagCount} inline <style> tag(s) (expected 0).`);
}

const cdnMatches = betaHtml.match(/(https?:\/\/)?(fonts\.googleapis|fonts\.gstatic|use\.fontawesome|cdn\.jsdelivr|unpkg\.com|cdnjs\.)/gi) || [];
if (cdnMatches.length > 0) {
  errors.push(`beta.html references external CDNs: ${cdnMatches.join(', ')}`);
}

const lazyTplCount = (betaHtml.match(/<template\s+data-lazy-tpl>/g) || []).length;
if (lazyTplCount < 8) {
  errors.push(`beta.html expected at least 8 <template data-lazy-tpl> wrappers, found ${lazyTplCount}.`);
}

// Three.js vendor bundle budget check (< 600 KB raw)
const vendorThreePath = path.join(ROOT, 'assets/js/vendor/three.bundle.mjs');
if (fs.existsSync(vendorThreePath)) {
  const vendorBytes = fs.statSync(vendorThreePath).size;
  if (vendorBytes >= 600_000) {
    errors.push(`assets/js/vendor/three.bundle.mjs exceeds 600 KB budget (${vendorBytes} bytes).`);
  }
}

// Icons zero-MutationObserver check
const iconsPath = path.join(ROOT, 'assets/js/beta/icons.js');
const iconsJs = srcMap.get(iconsPath) || fs.readFileSync(iconsPath, 'utf8');
if (iconsJs.includes('MutationObserver')) {
  errors.push('assets/js/beta/icons.js must not use a global MutationObserver.');
}

// Service Worker precache manifest existence + duplicate + byte budget check
const swPath = path.join(ROOT, 'sw.js');
const swJs = srcMap.get(swPath) || fs.readFileSync(swPath, 'utf8');
const matchBlock = swJs.match(/const\s+BETA_CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
if (!matchBlock) {
  errors.push('sw.js missing BETA_CORE_ASSETS array.');
} else {
  const entries = [...matchBlock[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const coreSeen = new Set();
  let totalBytes = 0;
  for (const rel of entries) {
    if (coreSeen.has(rel)) {
      errors.push(`sw.js duplicate entry in BETA_CORE_ASSETS: ${rel}`);
      continue;
    }
    coreSeen.add(rel);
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
    const lazyEntries = [...lazyBlock[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    const lazySeen = new Set();
    for (const rel of lazyEntries) {
      if (lazySeen.has(rel)) {
        errors.push(`sw.js duplicate entry in BETA_LAZY_ASSETS: ${rel}`);
        continue;
      }
      lazySeen.add(rel);
      if (coreSeen.has(rel)) {
        errors.push(`sw.js asset listed in BOTH BETA_CORE_ASSETS and BETA_LAZY_ASSETS: ${rel}`);
      }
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
      const src = srcMap.get(f) || fs.readFileSync(f, 'utf8');
      const lineCount = src.split(/\r?\n/).length;
      if (lineCount >= 1500) {
        errors.push(`JS module exceeds 1,500-line budget (${lineCount} lines): ${rel}`);
      } else if (lineCount >= 1300) {
        budgetWarnings.push(`JS approaching 1,500-line budget (${lineCount}L): ${rel}`);
      }
    }
    const cssDir = path.join(ROOT, 'assets/style/beta');
    if (fs.existsSync(cssDir)) {
      const lazyCssSet = new Set(['studios_core.css', 'studios.css', 'labs.css', 'labs_research.css', 'atlas_eval.css', 'eval_pedagogy.css', 'guides.css', 'three_view_mode.css']);
      for (const entry of fs.readdirSync(cssDir, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.css') || entry.name === 'tokens.css') continue;
        const full = path.join(cssDir, entry.name);
        const cssSrc = fs.readFileSync(full, 'utf8');
        const lineCount = cssSrc.split(/\r?\n/).length;
        if (lineCount >= 1050) {
          errors.push(`CSS module exceeds 1,050-line budget (${lineCount} lines): assets/style/beta/${entry.name}`);
        } else if (lineCount >= 900) {
          budgetWarnings.push(`CSS approaching 1,050-line budget (${lineCount}L): assets/style/beta/${entry.name}`);
        }
        if (lazyCssSet.has(entry.name) && !/^@layer\s+components\s*\{/m.test(cssSrc)) {
          errors.push(`Lazy CSS missing @layer components wrapper (cascade inversion risk): assets/style/beta/${entry.name}`);
        }
        if (entry.name === 'eval_pedagogy.css') {
          const leakRe = /(?:^|\n)\s*(?:\.atlas-|#atlas-|\.codon-cell\b|\.wb-)/m;
          if (leakRe.test(cssSrc)) {
            errors.push('eval_pedagogy.css contains non-Evaluation selectors (.atlas-/#atlas-/.codon-cell/.wb-)');
          }
        }
        if ((entry.name === 'labs.css' || entry.name === 'labs_research.css') && /(?:^|\n)\s*(?:\.atlas-|#atlas-)/m.test(cssSrc)) {
          errors.push(`assets/style/beta/${entry.name} contains Atlas selectors`);
        }
      }
    }
    // Zero setInterval em controladores de animação 3D (devem usar requestAnimationFrame / onFrame 60fps)
    const noInterval3dTargets = [
      path.join(ROOT, 'assets/js/beta/advanced_genomics_studio.js'),
      path.join(ROOT, 'assets/js/beta/workbench/lab_crispr_karyo.js'),
      ...collectJsFiles(path.join(ROOT, 'assets/js/beta/three'))
    ];
    for (const f of noInterval3dTargets) {
      if (!fs.existsSync(f)) continue;
      const src = srcMap.get(f) || fs.readFileSync(f, 'utf8');
      if (/\bsetInterval\s*\(/.test(src)) {
        errors.push(`setInterval prohibited in 3D animation controller (use 60fps onFrame/RAF): ${path.relative(ROOT, f)}`);
      }
    }
  }
  const iconDefs = new Set([...iconsJs.matchAll(/^\s*'?([a-z0-9-]+)'?\s*:/gm)].map((m) => m[1]));
  const iconSkip = new Set(['fw', 'spin', 'pulse', 'xs', 'sm', 'lg', '2x']);
  const iconTargets = [path.join(ROOT, 'beta.html'), ...collectJsFiles(path.join(ROOT, 'assets/js/beta'))];
  for (const f of iconTargets) {
    const src = f.endsWith('beta.html') ? betaHtml : (srcMap.get(f) || fs.readFileSync(f, 'utf8'));
    for (const m of src.matchAll(/\bfa-([a-z][a-z0-9-]*)\b/g)) {
      const name = m[1];
      if (!iconSkip.has(name) && !iconDefs.has(name)) {
        errors.push(`Missing icon "${name}" in assets/js/beta/icons.js (referenced in ${path.relative(ROOT, f)})`);
      }
    }
  }
  for (const w of budgetWarnings) {
    console.log(`[check WARN] ${w}`);
  }
  console.log(`[check] JS files verified: ${jsFiles.length} (${USE_V8 ? 'v8' : 'esbuild'})`);
  console.log(`[check] beta.html inline styles: ${inlineStyleCount} | <style> tags: ${inlineStyleTagCount} | lazy templates: ${lazyTplCount} | CDN refs: ${cdnMatches.length}`);
  console.log(`[check] sw.js precache entries: ${entries.length} | raw size: ${(totalBytes / 1024).toFixed(1)} KB`);
}

// Context, logs, skills & hooks governance checks
let swVersion = 'unknown';
try {
  swVersion = detectSwVersion(ROOT);
} catch (err) {
  errors.push(err.message);
}

const agentsPath = path.join(ROOT, 'AGENTS.md');
const agentsLines = countLines(agentsPath);
if (!fs.existsSync(agentsPath)) {
  errors.push('AGENTS.md missing at repository root.');
} else {
  if (agentsLines > 45) errors.push(`AGENTS.md exceeds 45-line budget (${agentsLines} lines).`);
  const agentsText = fs.readFileSync(agentsPath, 'utf8');
  if (!agentsText.includes('<type>: v<N> -')) {
    errors.push('AGENTS.md must document commit format "<type>: v<N> -".');
  }
}

const statePath = path.join(ROOT, 'docs', 'PROJECT_STATE.md');
const stateLines = countLines(statePath);
if (!fs.existsSync(statePath)) {
  errors.push('docs/PROJECT_STATE.md missing.');
} else {
  if (stateLines > 95) errors.push(`docs/PROJECT_STATE.md exceeds 95-line budget (${stateLines} lines).`);
  const stateVer = parseProjectStateVersion(ROOT);
  if (swVersion !== 'unknown' && stateVer !== swVersion) {
    errors.push(`docs/PROJECT_STATE.md version (${stateVer || 'missing'}) out of sync with sw.js (${swVersion}).`);
  }
}

const indexPath = path.join(ROOT, 'docs', 'logs', 'INDEX.md');
if (!fs.existsSync(indexPath)) {
  errors.push('docs/logs/INDEX.md missing.');
} else {
  const indexVer = parseIndexTopVersion(ROOT);
  if (swVersion !== 'unknown' && indexVer !== swVersion) {
    errors.push(`docs/logs/INDEX.md top row version (${indexVer || 'missing'}) out of sync with sw.js (${swVersion}).`);
  }
}

const logsDir = path.join(ROOT, 'docs', 'logs');
const curLogPath = path.join(logsDir, `${swVersion}.md`);
const curLogLines = countLines(curLogPath);
if (swVersion !== 'unknown' && !fs.existsSync(curLogPath)) {
  errors.push(`docs/logs/${swVersion}.md missing for current sw.js version.`);
}
if (fs.existsSync(logsDir)) {
  for (const entry of fs.readdirSync(logsDir, { withFileTypes: true })) {
    if (!entry.isFile() || !/^v\d+\.md$/.test(entry.name)) continue;
    const lc = countLines(path.join(logsDir, entry.name));
    if (lc > 140) errors.push(`docs/logs/${entry.name} exceeds 140-line budget (${lc} lines).`);
  }
}

const pitfallsPath = path.join(ROOT, 'docs', 'PITFALLS.md');
if (fs.existsSync(pitfallsPath)) {
  const pitLines = countLines(pitfallsPath);
  if (pitLines > 140) errors.push(`docs/PITFALLS.md exceeds 140-line budget (${pitLines} lines).`);
}

let skillsCount = 0;
const skillsDir = path.join(ROOT, '.agents', 'skills');
if (fs.existsSync(skillsDir)) {
  for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const skillMd = path.join(skillsDir, entry.name, 'SKILL.md');
    if (!fs.existsSync(skillMd)) {
      errors.push(`.agents/skills/${entry.name}/SKILL.md missing.`);
      continue;
    }
    skillsCount++;
    const raw = fs.readFileSync(skillMd, 'utf8');
    const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!fm || !/^name:\s*\S+/m.test(fm[1]) || !/^description:\s*\S+/m.test(fm[1])) {
      errors.push(`.agents/skills/${entry.name}/SKILL.md missing valid YAML frontmatter (name/description).`);
    }
  }
}

const hooksJsonPath = path.join(ROOT, '.agents', 'hooks.json');
if (fs.existsSync(hooksJsonPath)) {
  try {
    const hooksCfg = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
    const hooksDir = path.dirname(hooksJsonPath);
    const cmds = [];
    const collectCmds = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) { node.forEach(collectCmds); return; }
      if (typeof node.command === 'string') cmds.push(node.command);
      Object.values(node).forEach(collectCmds);
    };
    collectCmds(hooksCfg);
    for (const cmd of cmds) {
      for (const m of cmd.matchAll(/(?:\.\.\/|\.\/)[\w./-]+\.(?:mjs|js|sh|ps1)/g)) {
        const target = path.resolve(hooksDir, m[0]);
        if (!fs.existsSync(target)) {
          errors.push(`.agents/hooks.json references missing script: ${m[0]}`);
        }
      }
    }
  } catch (err) {
    errors.push(`.agents/hooks.json invalid JSON: ${err.message}`);
  }
}

if (!fs.existsSync(path.join(ROOT, 'docs', 'CODE_INDEX.md'))) {
  console.log('[check WARN] docs/CODE_INDEX.md ausente (rode: npm run context:index)');
}
if (!fs.existsSync(path.join(ROOT, 'docs', 'DOM_IDS_MAP.md'))) {
  console.log('[check WARN] docs/DOM_IDS_MAP.md ausente (rode: npm run context:dom)');
}

console.log(`[check] context & logs: sw=${swVersion} | AGENTS=${agentsLines}L | PROJECT_STATE=${stateLines}L | log=${curLogLines}L | skills=${skillsCount}`);

if (errors.length) {
  for (const e of errors) console.error(`[check FAIL] ${e}`);
  process.exit(1);
}
console.log('[check OK] All static engineering gates passed.');
