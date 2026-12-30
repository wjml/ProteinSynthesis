# Log de Versao — v<N>

> **Orcamento:** manter este arquivo em `<= 140` linhas para consulta rapida e economica em tokens.

## 1. Metadados

- **Versao `sw.js`:** `v<N>`
- **Data:** `YYYY-MM-DD`
- **Commits:** `<hash1>`, `<hash2>`
- **Portoes:** `check` OK | `test:unit` N/N OK | `i18n:audit` OK | `test:smoke` OK | `test:anim` OK

## 2. Alteracoes e Decisoes Tecnicas

- **Area 1:** resumo objetivo da mudanca (`caminho/do/arquivo.js`).
- **Area 2:** resumo objetivo da mudanca (`caminho/do/arquivo.css`).

## 3. Causas-Raiz Resolvidas

- **Sintoma:** descricao curta -> **Causa:** motivo raiz -> **Correcao:** mudanca aplicada -> **Blindagem:** teste/invariante adicionado.

## 4. Matriz de Evidencias Visuais 2D + 3D (`evidence/v<N>/`)

Gerado por `npm run qa:visual` (13 grades `3x3` de 9 frames + 4 tiras `2x2` de alta definicao; telemetria completa em [manifest.json](evidence/v<N>/manifest.json)).

| # | Folha de Contato | Tipo | Frames | Faixa `Δ%` | Veredito IA | Observacoes |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| 01 | [01_replication_2d_3x3.png](evidence/v<N>/01_replication_2d_3x3.png) | 2D 3x3 | 9 | — | Pendente | |
| 02 | [02_replication_3d_3x3.png](evidence/v<N>/02_replication_3d_3x3.png) | 3D 3x3 | 9 | — | Pendente | |
| 03 | [03_transcription_2d_3x3.png](evidence/v<N>/03_transcription_2d_3x3.png) | 2D 3x3 | 9 | — | Pendente | |
| 04 | [04_transcription_3d_3x3.png](evidence/v<N>/04_transcription_3d_3x3.png) | 3D 3x3 | 9 | — | Pendente | |
| 05 | [05_ribosome_2d_3x3.png](evidence/v<N>/05_ribosome_2d_3x3.png) | 2D 3x3 | 9 | — | Pendente | |
| 06 | [06_ribosome_3d_3x3.png](evidence/v<N>/06_ribosome_3d_3x3.png) | 3D 3x3 | 9 | — | Pendente | |
| 07 | [07_protein_2d_3x3.png](evidence/v<N>/07_protein_2d_3x3.png) | 2D 3x3 | 9 | — | Pendente | |
| 08 | [08_protein_3d_3x3.png](evidence/v<N>/08_protein_3d_3x3.png) | 3D 3x3 | 9 | — | Pendente | |
| 09 | [09_dogma_2d_3x3.png](evidence/v<N>/09_dogma_2d_3x3.png) | 2D 3x3 | 9 | — | Pendente | |
| 10 | [10_dogma_3d_3x3.png](evidence/v<N>/10_dogma_3d_3x3.png) | 3D 3x3 | 9 | — | Pendente | |
| 11 | [11_karyotype_3d_3x3.png](evidence/v<N>/11_karyotype_3d_3x3.png) | 3D 3x3 | 9 | — | Pendente | |
| 12 | [12_regulation_3d_3x3.png](evidence/v<N>/12_regulation_3d_3x3.png) | 3D 3x3 | 9 | — | Pendente | |
| 13 | [13_labs_extra_3d_3x3.png](evidence/v<N>/13_labs_extra_3d_3x3.png) | 3D 3x3 | 9 | — | Pendente | |
| 14 | [14_split_seq_length_2x2.png](evidence/v<N>/14_split_seq_length_2x2.png) | 2D+3D 2x2 | 4 | — | Pendente | |
| 15 | [15_protein_presets_2x2.png](evidence/v<N>/15_protein_presets_2x2.png) | 3D 2x2 | 4 | — | Pendente | |
| 16 | [16_regulation_2d_and_cytogen_2x2.png](evidence/v<N>/16_regulation_2d_and_cytogen_2x2.png) | 2D 2x2 | 4 | — | Pendente | |
| 17 | [17_atlas_ui_and_3d_2x2.png](evidence/v<N>/17_atlas_ui_and_3d_2x2.png) | UI+3D 2x2 | 4 | — | Pendente | |

## 5. Pendencias / Proximos Passos

- Nenhum item critico pendente.
