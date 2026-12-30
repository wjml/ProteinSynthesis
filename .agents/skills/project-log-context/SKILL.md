---
name: project-log-context
description: Protocolo economico em tokens para contexto, cold-start e registro de logs de versao do ProteinSynthesis 3.0. Usar ao iniciar uma nova conversa no projeto, ao consultar historico/decisoes anteriores ou ao encerrar uma rodada relevante com atualizacao de docs/PROJECT_STATE.md e docs/logs/v<N>.md.
---

# Protocolo de Logs e Contexto Economico em Tokens (ProteinSynthesis 3.0)

Este fluxo evita varrer dezenas de arquivos a cada nova sessao e garante rastreabilidade rapida de decisoes, causas-raiz e evidencias visuais 2D+3D.

## 1. Protocolo de Cold-Start (Nova Conversa — `< 1.500` tokens)

1. **Ler primeiro `docs/PROJECT_STATE.md`** (`<= 110` linhas): obtem versao atual do `sw.js`, mapa de arquitetura, inventario de animacoes, portoes e armadilhas conhecidas.
2. **Se precisar de historico recente:** ler `docs/logs/INDEX.md` (1 linha por versao) e abrir apenas o `docs/logs/v<N>.md` mais recente ou relacionado ao modulo em foco.
3. **Evidencias visuais sob demanda:** abrir imagens em `docs/logs/evidence/v<N>/*.png` apenas quando diagnosticar regressao visual ou validar mudancas no modulo correspondente.

## 2. Protocolo de Fechamento de Rodada / Versao

Sempre que concluir uma rodada significativa de alteracoes (especialmente envolvendo animacoes 2D/3D, estúdios, labs, Atlas ou portoes):

1. **Gerar e inspecionar evidencias visuais:** rodar `npm run qa:visual` (gera `docs/logs/evidence/v<N>/` com 17 folhas 3x3/2x2 e `manifest.json`) e validar com a skill `visual-animation-qa`.
2. **Criar ou atualizar `docs/logs/v<N>.md`:**
   - Basear-se em `docs/logs/TEMPLATE.md` mantendo o limite estrito de `<= 140` linhas.
   - Registrar commits, decisoes tecnicas, causas-raiz (`Sintoma -> Causa -> Correcao -> Teste`) e preencher a matriz das 17 folhas de contato com `Δ%` e veredito IA.
3. **Atualizar `docs/logs/INDEX.md`:** adicionar ou atualizar exatamente **1 linha** no topo da tabela para `v<N>`.
4. **Atualizar `docs/PROJECT_STATE.md`:** atualizar versao, ultimo marco, status dos portoes e eventuais novas armadilhas criticas, mantendo estritamente `<= 110` linhas.

## 3. Higiene de Repositorio e Ciclo de Vida de Evidencias

- `docs/PROJECT_STATE.md` e `docs/logs/*.md` sao **versionados no git** (texto puro, enxutos e diffaveis).
- `docs/logs/evidence/` e **gitignored** (PNGs de alta resolucao e `manifest.json` ficam locais para revisao 1-clique sem inflar o repositorio git).
- Nunca duplicar relatorios longos na raiz do projeto nem criar arquivos soltos de auditoria (`auditoria.md`, `drawing-*.png`, `final*.txt`).
