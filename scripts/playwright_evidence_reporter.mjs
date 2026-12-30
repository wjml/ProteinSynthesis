/**
 * scripts/playwright_evidence_reporter.mjs
 * Reporter customizado Playwright que arquiva AUTOMATICAMENTE todos os prints
 * (de testes aprovados ou falhos) em docs/logs/evidence/v<N>/playwright/
 * e gera/mescla run_manifest.json para consulta rapida nos logs do projeto.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function detectSwVersion() {
  try {
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const m = sw.match(/protein-synthesis-beta-(v\d+)/);
    return m ? m[1] : 'v192';
  } catch {
    return 'v192';
  }
}

function slugify(str) {
  return String(str || 'test')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 90) || 'test';
}

export default class PlaywrightEvidenceReporter {
  constructor() {
    this.version = detectSwVersion();
    this.outDir = path.join(ROOT, 'docs', 'logs', 'evidence', this.version, 'playwright');
    this.entries = [];
  }

  onBegin() {
    fs.mkdirSync(this.outDir, { recursive: true });
  }

  onTestEnd(test, result) {
    const project = slugify(test.parent?.project?.()?.name || 'default');
    const specFile = slugify(path.basename(test.location?.file || 'spec', '.js'));
    const testSlug = slugify(test.title);
    const saved = [];

    const attachments = result.attachments || [];
    let imgIdx = 0;
    for (const att of attachments) {
      if (!att.contentType || !att.contentType.startsWith('image/')) continue;
      imgIdx++;
      const ext = att.contentType.includes('jpeg') ? '.jpg' : '.png';
      const suffix = imgIdx > 1 ? `_${imgIdx}` : '';
      const projDir = path.join(this.outDir, project);
      fs.mkdirSync(projDir, { recursive: true });
      const fileName = `${specFile}__${testSlug}${suffix}${ext}`;
      const destPath = path.join(projDir, fileName);
      try {
        if (att.path && fs.existsSync(att.path)) {
          fs.copyFileSync(att.path, destPath);
          saved.push(path.relative(ROOT, destPath).replace(/\\/g, '/'));
        } else if (att.body) {
          fs.writeFileSync(destPath, att.body);
          saved.push(path.relative(ROOT, destPath).replace(/\\/g, '/'));
        }
      } catch {}
    }

    this.entries.push({
      id: `${project}/${specFile}/${testSlug}`,
      project,
      spec: path.basename(test.location?.file || ''),
      title: test.title,
      status: result.status,
      durationMs: result.duration,
      retry: result.retry,
      screenshots: saved,
      timestamp: new Date().toISOString()
    });
  }

  onEnd(result) {
    fs.mkdirSync(this.outDir, { recursive: true });
    const manifestPath = path.join(this.outDir, 'run_manifest.json');
    const byId = new Map();

    if (fs.existsSync(manifestPath)) {
      try {
        const prev = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        for (const t of prev.tests || []) byId.set(t.id, t);
      } catch {}
    }
    for (const e of this.entries) byId.set(e.id, e);

    const tests = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
    const totalScreenshots = tests.reduce((s, t) => s + (t.screenshots?.length || 0), 0);
    const passed = tests.filter((t) => t.status === 'passed').length;
    const failed = tests.filter((t) => t.status !== 'passed' && t.status !== 'skipped').length;

    const manifest = {
      version: this.version,
      updatedAt: new Date().toISOString(),
      lastRunStatus: result.status,
      summary: {
        totalTests: tests.length,
        passed,
        failed,
        totalScreenshots
      },
      tests
    };
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  }
}
