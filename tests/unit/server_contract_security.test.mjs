import test from 'node:test';
import assert from 'node:assert/strict';
import { BETA_CSP, isBlockedProbePath } from '../../src/server/security.js';
import { hashAdminPassword, verifyAdminPassword } from '../../src/server/admin_auth.js';
import { normalizeVaultLang } from '../../src/api/content_vault.js';
import { sanitizeClassCode } from '../../src/telemetry/store.js';

test('security: BETA_CSP e estrito (zero unsafe-eval) e isBlockedProbePath bloqueia sondas', () => {
  assert.ok(typeof BETA_CSP === 'string' && BETA_CSP.includes("default-src 'self'"));
  assert.equal(BETA_CSP.includes('unsafe-eval'), false, 'BETA_CSP nao pode conter unsafe-eval');

  for (const probe of ['/.env', '/.git/config', '/wp-admin', '/wp-login.php', '/xmlrpc.php', '/index.php', '/admin/config.PHP', '/server.js']) {
    assert.equal(isBlockedProbePath(probe), true, `Esperava bloqueio para ${probe}`);
  }
  assert.equal(isBlockedProbePath('/beta'), false);
});

test('admin_auth: hashAdminPassword + verifyAdminPassword aceita valida e rejeita invalida', () => {
  const hash = hashAdminPassword('Senha-Segura-2026!');
  assert.ok(hash && hash.length > 20);
  assert.equal(verifyAdminPassword('Senha-Segura-2026!', hash), true);
  assert.equal(verifyAdminPassword('Senha-Errada', hash), false);
});

test('content_vault: normalizeVaultLang bloqueia path traversal e retorna fallback seguro', () => {
  assert.equal(normalizeVaultLang('../../etc/passwd'), 'pt-BR');
  assert.equal(normalizeVaultLang('en-US'), 'en');
  assert.equal(normalizeVaultLang('ar'), 'ar');
  assert.equal(normalizeVaultLang(''), 'pt-BR');
});

test('telemetry: sanitizeClassCode remove XSS/SQLi e limita tamanho', () => {
  const xss = sanitizeClassCode('<script>alert(1)</script> BIO-2026');
  assert.equal(xss.includes('<'), false);
  assert.equal(xss.includes('>'), false);
  assert.ok(xss.length <= 32);

  const huge = sanitizeClassCode('A'.repeat(200));
  assert.ok(huge.length <= 32);
});
