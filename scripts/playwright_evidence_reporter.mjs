/**
 * scripts/playwright_evidence_reporter.mjs
 * Reporter customizado Playwright que arquiva AUTOMATICAMENTE todos os prints
 * (de testes aprovados ou falhos) em docs/logs/evidence/v<N>/playwright/
 * e gera/mescla run_manifest.json para consulta rapida nos logs do projeto.
 */
import fs from 'node:fs';
import path from 'node:path';
import { detectSwVersion, pruneEvidence } from './lib/context_utils.mjs';

const ROOT = process.cwd();

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
    this.version = detectSwVersion(ROOT);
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
    const projDir = path.join(this.outDir, project);
    const prefix = `${specFile}__${testSlug}`;
    if (fs.existsSync(projDir)) {
      const orphanRe = new RegExp(`^${escapeRegExp(prefix)}(_\\d+)?\\.(png|jpg|webp)$`);
      for (const f of fs.readdirSync(projDir)) {
        if (orphanRe.test(f)) {
          try { fs.rmSync(path.join(projDir, f), { force: true }); } catch {}
        }
      }
    }
    let imgIdx = 0;
    for (const att of attachments) {
      if (!att.contentType || !att.contentType.startsWith('image/')) continue;
      imgIdx++;
      const ext = att.contentType.includes('jpeg') ? '.jpg' : att.contentType.includes('webp') ? '.webp' : '.png';
      const suffix = imgIdx > 1 ? `_${imgIdx}` : '';
      fs.mkdirSync(projDir, { recursive: true });
      const fileName = `${prefix}${suffix}${ext}`;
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

    if (process.env.PW_EVIDENCE_RESET !== '1' && fs.existsSync(manifestPath)) {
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
    try { pruneEvidence(ROOT, { keep: 2 }); } catch {}
  }
}
