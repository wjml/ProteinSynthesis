/**
 * scripts/hash_admin_password.mjs
 * Gera hash scrypt seguro (ADMIN_PASSWORD_HASH) para colar no arquivo .env.
 * Uso:
 *   npm run admin:hash -- --password="SuaSenhaForteAqui"
 *   ou: ADMIN_PASSWORD="SuaSenhaForteAqui" npm run admin:hash
 */

import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { hashAdminPassword } from '../src/server/admin_auth.js';

async function main() {
  const argPwd = process.argv.find((a) => a.startsWith('--password='))?.slice('--password='.length);
  let password = argPwd || process.env.ADMIN_PASSWORD || '';

  if (!password) {
    const rl = readline.createInterface({ input, output });
    try {
      password = await rl.question('Digite a senha administrativa (>= 8 caracteres): ');
    } finally {
      rl.close();
    }
  }

  if (password.length < 8) {
    console.error('Erro: a senha administrativa deve ter pelo menos 8 caracteres.');
    process.exit(1);
  }

  const hash = hashAdminPassword(password);
  console.log('\nCole a linha abaixo no seu arquivo .env:\n');
  console.log(`ADMIN_PASSWORD_HASH=${hash}\n`);
}

main().catch((err) => {
  console.error('[admin:hash FAIL]', err?.message || err);
  process.exit(1);
});
