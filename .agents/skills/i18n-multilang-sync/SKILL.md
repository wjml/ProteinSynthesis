---
name: i18n-multilang-sync
description: Protocolo de internacionalizacao dos 12 idiomas, cofre pedagogico, RTL arabe e auditoria automatica do ProteinSynthesis 3.0. Usar sempre que adicionar ou editar textos visiveis na UI, HUD 3D, Atlas, Avaliacao, guias ou dicionarios em assets/i18n/ e src/i18n/.
---

# i18n Multi-Idioma (12 Idiomas + RTL) — ProteinSynthesis 3.0

O ProteinSynthesis 3.0 suporta **12 idiomas** (`pt-BR` base + 11 pacotes traduzidos em `assets/i18n/<lang>/` e cofre pedagogico em `src/i18n/<lang>/`), incluindo **RTL arabe** (`?lang=ar`).

## 1. Regras Inviolaveis

- **Placeholders identicos:** toda variavel `{nome}` na chave origem DEVE aparecer intacta em todas as traducoes.
- **Tokens cientificos intocaveis:** nunca traduzir nem remover `5'`, `3'`, `AUG`, `UAA`, `UAG`, `UGA`, simbolos IUPAC de bases/aminoacidos ou unidades (`pb`, `nt`, `kDa`, `pI`).
- **Chaves obrigatorias de HUD 3D:** manter todas as chaves de `REQUIRED_3D_HUD_KEYS` em `scripts/i18n_audit.mjs` presentes nos 11 idiomas (`Rótulos`, `Corte`, `Auto-girar`, `Resetar câmera`, `Explorar em 3D`, `Voltar ao 2D`, `Visão Geral`, `Modo de visualização 2D / 3D`, etc.).
- **Sem lixo JS:** nunca registrar trechos com `.slice(` ou `? "` nem strings JSON serializadas `["..."]` como valores.
- **Reatividade 2D/3D:** componentes dinamicos (legendas, pins 3D, HUD) devem ouvir `beta:settings-changed` e traduzir via `assets/js/beta/core/i18n.js` / `i18n_dom.js`.

## 2. Fluxo de Alteracao e Verificacao

1. Editar/extrair chaves em `assets/i18n/<lang>/` (publico) e/ou `src/i18n/<lang>/` (cofre de questoes/ENEM/casos clinicos — conferir `src/api/content_vault.js`).
2. Rodar auditoria estatica dos 12 idiomas:
   ```bash
   npm run i18n:audit
   ```
3. Quando alterar textos de interface ou DOM:
   ```bash
   npm run test:unit:i18n
   npm run i18n:dom-audit
   ```
4. Para mudancas de layout/CSS, validar RTL arabe (`?lang=ar`) + `axe-core` WCAG AA (coberto em `tests/specs/beta_3d.spec.js` e `tests/specs/beta_i18n.spec.js`).
