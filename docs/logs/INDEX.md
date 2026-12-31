# Indice de Logs — ProteinSynthesis 3.0

Registro cronologico enxuto (1 linha por versao, valido para qualquer tipo de mudanca). Use a coluna `Modulos/Tags` para grep rapido e abra um log especifico apenas sob demanda.

| Versao | Data | Categorias | Modulos/Tags | Resumo | QA / Prints | Log | Evidencias Locais |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| `v193` | 2026-12-31 | `chore,security,perf,fix,ui,test,ci` | `security,build,deadcode,ci,dogma2d,sw,webgl,mobile,tablet,fast-check` | Hardening `.php`, `build_prod` em memoria, deadcode `knip`, `oxlint` CI, fix `09_dogma_2d` (20/20), `BETA_CORE_ASSETS` `777.6 KB`, telemetria GPU zero-leak, mobile/tablet e `fast-check` nos 4 motores | 20/20 (600f) + 6/6 PW | [v193.md](v193.md) | `docs/logs/evidence/v193/` |
| `v192` | 2026-12-30 | `fix,test,chore,docs` | `dna3d,aa3d,plasmid3d,qa,playwright,hooks,logs` | Remove fitas fantasmas B/A/Z-DNA 3D + artefatos AA/Plasmideo; reporter Playwright; QA 3 camadas `2x2`/`3x3`/`5x6`; hooks Antigravity, `CODE_INDEX`, `PITFALLS` e gates de contexto | 20/20 (600f) + 14/14 PW | [v192.md](v192.md) | `docs/logs/evidence/v192/` |
| `v191` | 2026-12-30 | `fix,test,docs` | `transcription,2d3d,qa,svg` | Pipeline QA visual 2D+3D inicial (17 folhas / 133 quadros), full-sweep unit/E2E e fix Transcricao `2D+3D` 90pb (`stackBoth` + `viewBox`) | 17/17 (133f) | [v191.md](v191.md) | *(podado pela politica de retencao)* |
| `v190` | 2026-12-30 | `feat,fix,chore` | `three3d,rscu,atlas,css-layer,logs` | Reconstrucao 3D 60fps, zero FOUC, RSCU >100pb, Atlas TOC `@layer`, limpeza repo, arquitetura de logs e skills | 16/17 -> fix v191 | [v191.md](v191.md) | *(podado pela politica de retencao)* |
