---
name: backend-security-release
description: Protocolo de backend Express, seguranca CSP/auth/cofre, telemetria LGPD, build de producao dist/ e release de versao no ProteinSynthesis 3.0. Usar sempre que alterar server.js, src/, sw.js, scripts/build_prod.mjs ou preparar deploy/release.
---

# Backend, Seguranca & Release — ProteinSynthesis 3.0

Cobre o servidor Express (`server.js`), cofre pedagogico (`src/api/content_vault.js`), autenticacao admin (`src/server/admin_auth.js`), CSP/headers (`src/server/security.js`), telemetria (`src/telemetry/store.js`), Service Worker (`sw.js`) e build `dist/`.

## 1. Guardrails de Seguranca e Arquitetura

- **CSP estrito zero-eval (`src/server/security.js`):** manter `BETA_CSP` sem `unsafe-eval`, sem `new Function`, sem CDNs externos e `isBlockedProbePath` bloqueando sondas (`/.env`, `/.git`, `/wp-login.php`).
- **Segredos nunca expostos:** nunca logar `SESSION_SECRET`, `ADMIN_PASSWORD_HASH` ou `DATABASE_URL`; usar `getRedactedEnvSummary(env)` em `src/server/env.js`.
- **Cofre e sessao (`src/api/content_vault.js`, `src/server/session.js`):** validar/normalizar idiomas (`normalizeVaultLang`) contra path traversal; preservar TTL `28800s` (8h) do cookie `ps_boot` e tokens assinados.
- **Telemetria LGPD (`src/telemetry/store.js`):** sanitizar `classCode` (`sanitizeClassCode`) e manter hash diario anonimizado de visitantes.
- **Service Worker (`sw.js`):** todo `.js` em `assets/js/beta/` deve estar em `BETA_CORE_ASSETS` (`<= 1,05 MB` raw) ou `BETA_LAZY_ASSETS` (nunca nos dois). Nunca tocar `index.html` nem `/classic`.

## 2. Checklist de Release / Bump de Versao

1. Ao alterar runtime de producao, incrementar `v<N>` nos 4 caches de `sw.js`.
2. Rodar:
   ```bash
   npm run verify:quiet
   npm run test:unit:server
   npm run i18n:audit
   npm run build:fast      # ou npm run build para ofuscacao completa
   npm run deploy:check
   ```
3. Atualizar logs/estado (`npm run logs:sync`, `docs/logs/v<N>.md`, `docs/logs/INDEX.md`, `docs/PROJECT_STATE.md`) e regenerar indices (`npm run context:all`).
4. Commit no padrao `<type>: v<N> - <resumo>` (nunca dar `git push` sem pedido explicito).
