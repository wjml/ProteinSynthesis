import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  countLines,
  detectSwVersion,
  parseIndexTopVersion,
  parseProjectStateVersion,
  pruneEvidence
} from '../../scripts/lib/context_utils.mjs';

const ROOT = process.cwd();

function runHook(relScript, payload, cwd = path.join(ROOT, '.agents')) {
  const scriptPath = path.resolve(ROOT, relScript);
  const stdout = execFileSync(process.execPath, [scriptPath], {
    cwd,
    input: JSON.stringify(payload),
    encoding: 'utf8',
    timeout: 5000
  });
  return JSON.parse(stdout);
}

test('context_utils detecta versao sw.js, PROJECT_STATE, INDEX e poda retencao local', () => {
  const swVer = detectSwVersion(ROOT);
  assert.match(swVer, /^v\d+$/);
  assert.equal(parseProjectStateVersion(ROOT), swVer);
  assert.equal(parseIndexTopVersion(ROOT), swVer);
  assert.ok(countLines(path.join(ROOT, 'AGENTS.md')) <= 45);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-prune-'));
  try {
    const ev = path.join(tmp, 'docs', 'logs', 'evidence');
    for (const v of ['v189', 'v190', 'v191', 'v192']) {
      fs.mkdirSync(path.join(ev, v), { recursive: true });
      fs.writeFileSync(path.join(ev, v, 'dummy.txt'), 'ok');
    }
    fs.mkdirSync(path.join(tmp, 'tests', 'test-results'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'tests', 'report'), { recursive: true });

    const res = pruneEvidence(tmp, { keep: 2, cleanPlaywrightTmp: true });
    assert.deepEqual(res.kept, ['v192', 'v191']);
    assert.deepEqual(res.removed, ['v190', 'v189']);
    assert.equal(res.cleanedTmp.length, 2);
    assert.equal(fs.existsSync(path.join(ev, 'v190')), false);
    assert.equal(fs.existsSync(path.join(ev, 'v192')), true);
    assert.equal(fs.existsSync(path.join(tmp, 'tests', 'test-results')), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('hook session_start.mjs emite protojson compacto com versao sw.js', () => {
  const swVer = detectSwVersion(ROOT);
  const out = runHook('scripts/hooks/session_start.mjs', {
    conversationId: 'test-conv',
    cwd: ROOT,
    hookEventName: 'SessionStart'
  });
  assert.ok(Array.isArray(out.injectSteps) && out.injectSteps.length === 1);
  const msg = out.injectSteps[0]?.systemMessage?.systemMessage || '';
  assert.ok(msg.includes(swVer), `snapshot deve incluir versao ${swVer}`);
  assert.ok(msg.length < 3500, `snapshot deve ser compacto (${msg.length} chars)`);
});

test('hook pre_tool_guard.mjs protege index.html, git push, commits e --reporter=list', () => {
  const pushRes = runHook('scripts/hooks/pre_tool_guard.mjs', {
    cwd: ROOT,
    toolCall: { name: 'run_command', args: { CommandLine: 'git push origin main' } }
  });
  assert.equal(pushRes.decision, 'ask');

  const badCommit = runHook('scripts/hooks/pre_tool_guard.mjs', {
    cwd: ROOT,
    toolCall: { name: 'run_command', args: { CommandLine: 'git commit -m "fix(beta): Serie 2 — bad"' } }
  });
  assert.equal(badCommit.decision, 'deny');

  const goodCommit = runHook('scripts/hooks/pre_tool_guard.mjs', {
    cwd: ROOT,
    toolCall: { name: 'run_command', args: { CommandLine: 'git commit -m "chore: v192 - melhora hooks e logs"' } }
  });
  assert.equal(goodCommit.decision, 'allow');

  const pwList = runHook('scripts/hooks/pre_tool_guard.mjs', {
    cwd: ROOT,
    toolCall: { name: 'run_command', args: { CommandLine: 'npx playwright test tests/specs/beta.spec.js --reporter=list' } }
  });
  assert.equal(pwList.decision, 'ask');

  const editIndex = runHook('scripts/hooks/pre_tool_guard.mjs', {
    cwd: ROOT,
    toolCall: { name: 'edit_file', args: { Path: path.join(ROOT, 'index.html') } }
  });
  assert.equal(editIndex.decision, 'ask');

  const editBeta = runHook('scripts/hooks/pre_tool_guard.mjs', {
    cwd: ROOT,
    toolCall: { name: 'edit_file', args: { Path: path.join(ROOT, 'beta.html') } }
  });
  assert.equal(editBeta.decision, 'allow');
});

test('hook stop_log_reminder.mjs respeita continuationActive e nao dispara sem drift de sw.js', () => {
  const cont = runHook('scripts/hooks/stop_log_reminder.mjs', {
    cwd: ROOT,
    continuationActive: true,
    terminationReason: 'NO_TOOL_CALL'
  });
  assert.deepEqual(cont, {});

  const idle = runHook('scripts/hooks/stop_log_reminder.mjs', {
    cwd: ROOT,
    continuationActive: false,
    terminationReason: 'NO_TOOL_CALL'
  });
  assert.deepEqual(idle, {});
});

test('gen_code_index.mjs --check e log_release.mjs executam com exit code 0', () => {
  const idxOut = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'gen_code_index.mjs'), '--check'], {
    cwd: ROOT,
    encoding: 'utf8'
  });
  assert.ok(idxOut.includes('context:index OK'));

  const domOut = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'gen_dom_ids_map.mjs'), '--check'], {
    cwd: ROOT,
    encoding: 'utf8'
  });
  assert.ok(domOut.includes('context:dom OK'));

  const affOut = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'affected_tests.mjs'), '--dry-run'], {
    cwd: ROOT,
    encoding: 'utf8'
  });
  assert.ok(affOut.includes('[affected]'));

  const syncOut = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'log_release.mjs')], {
    cwd: ROOT,
    encoding: 'utf8'
  });
  assert.ok(syncOut.includes('[logs:sync]'));
});

test('plugin global dev-context-kit possui manifesto valido e hooks funcionais com deferencia', () => {
  const pluginDir = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'dev-context-kit');
  const manifestPath = path.join(pluginDir, 'plugin.json');
  assert.ok(fs.existsSync(manifestPath), 'plugin.json de dev-context-kit deve existir');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.name, 'dev-context-kit');

  // Deferência inteligente: em workspace com .agents/hooks.json (como este repo), global_session_start retorna {}
  const deferred = JSON.parse(execFileSync(
    process.execPath,
    [path.join(pluginDir, 'scripts', 'hooks', 'global_session_start.mjs')],
    { cwd: pluginDir, input: JSON.stringify({ cwd: ROOT }), encoding: 'utf8', timeout: 5000 }
  ));
  assert.deepEqual(deferred, {});

  // Guardrail global protege arquivo .env real e bloqueia rm -rf /
  const envGuard = JSON.parse(execFileSync(
    process.execPath,
    [path.join(pluginDir, 'scripts', 'hooks', 'global_pre_tool_guard.mjs')],
    {
      cwd: pluginDir,
      input: JSON.stringify({ cwd: ROOT, toolCall: { name: 'edit_file', args: { Path: path.join(ROOT, '.env') } } }),
      encoding: 'utf8',
      timeout: 5000
    }
  ));
  assert.equal(envGuard.decision, 'ask');

  const rmGuard = JSON.parse(execFileSync(
    process.execPath,
    [path.join(pluginDir, 'scripts', 'hooks', 'global_pre_tool_guard.mjs')],
    {
      cwd: pluginDir,
      input: JSON.stringify({ cwd: ROOT, toolCall: { name: 'run_command', args: { CommandLine: 'rm -rf /' } } }),
      encoding: 'utf8',
      timeout: 5000
    }
  ));
  assert.equal(rmGuard.decision, 'deny');
});
