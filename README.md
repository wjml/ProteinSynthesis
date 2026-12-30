# ProteinSynthesis 3.0

Aplicação web interativa e **100% offline (PWA)** para ensino, pesquisa didática e visualização científica de **Biologia Molecular, Genética e Genômica Clínica** — do Ensino Médio / ENEM à Graduação e Pós-Graduação.

---

## Principais Recursos

### 1. Três Modos Cognitivos & Camadas Progressivas
- **Bancada Molecular (`Básico · Intermediário · Avançado`):** edição de DNA base a base ao vivo (mutação, inserção, deleção, desfazer), transcrição 5'→3', tradução N→C com propriedades físico-químicas, mini-sparkline Kyte-Doolittle, comparação Wild-Type × Mutante (HGVS), 6 quadros de leitura (ORFs), Código Genético Padrão (NCBI #1) e Mitocondrial (NCBI #2), drag-and-drop de arquivos `.fasta`/`.fa` + histórico rápido de sequências recentes, relatórios `.md`/`.csv`/`.json` e **16 Missões Práticas acionáveis**.
- **Atlas Vivo (11 Capítulos):** sumário vertical interativo minimizável, diagramas científicos SVG (Roda de Códons com suporte a Código Mitocondrial #2, Estruturas Zwitteriônicas dos 20 aminoácidos, Mitose/Meiose 3D, Regulação & Genômica), Flashcards com repetição espaçada (Leitner SRS) e Caderno de Anotações offline.
- **Avaliação & Docência:** Quiz Multi-Categoria (161+ questões + geradores dinâmicos + Caderno de Erros com SVG), Simulado ENEM cronometrado (`Padrão`, `AEE +50%`, `Livre`), Casos Clínicos Investigativos em 3 Etapas, Roteiros BNCC (50 min), Painel **Meu Progresso** com **Radar de Domínio de 8 eixos** e **Gerador de Listas A4** (versões Aluno/Professor, Cadernos A+B anti-cola, QR Code local e exportação LMS objetiva Moodle GIFT / Google Forms CSV).
- **Central de Guias & Tour Guiado Interativo:** Guia Completo, 17 Mini-Guias por módulo/laboratório e Tour Interativo com piloto automático em tempo real.

### 2. Quatro Estúdios Moleculares Tela-Cheia (*Split-Stage*)
1. **Replicação Semiconservativa** (Procarioto *E. coli* e Eucarioto Humano, Telômero, Alça Trombone, Proofreading 3'→5').
2. **Transcrição & Splicing** (RNA Pol II / σ⁷⁰, bolha 3D, Cap 5', Lariat, Splicing Alternativo, Modo Cirurgião e NMD).
3. **Tradução no Ribossomo** (80S / 70S, sítios E/P/A, Wobble, Polissomo e Desafio tRNA).
4. **Estrutura Polipeptídica (1ª a 4ª Ordem)** (ligação peptídica, α-hélice/folha-β Chou-Fasman, Desnaturação de Anfinsen com POE e patologia quaternária HbA vs. HbS).

### 3. Dez Laboratórios Integrados
`Síntese & ORFs` · `Dogma Central (com Zoom por Compartimento)` · `Genética Mendeliana` · `CRISPR-Cas9 / Cas12a (NHEJ, HDR, CBE/ABE)` · `Populações (Hardy-Weinberg, Deriva, Bulmer)` · `Heredogramas & Bayes (NSGC)` · `Cariótipo & Citogenética (Denver)` · `Diagnóstico Molecular (PCR SantaLucia NN, Gel PAGE UV, Sanger/Phred, RT-qPCR com Curva Padrão, Pairwise FASTA, ACMG .md)` · `Regulação, Epigenética & NMD (Operons lac/trp, PARPi)` · `Genômica Clínica (Curva PK CPIC, Mini-NGS VCF com drag-and-drop e pipeline VCF → ACMG → Bancada, Expansão de Trincas)`.

### 4. Temas, Acessibilidade, Sala de Aula & Offline
- **6 pares de temas Claro/Escuro** com `<meta name="theme-color">` dinâmico: *BioAteliê*, *Tepes Dusk (Alucard/Dracula)*, *Nordic Lab*, *Maison Luxe*, *Acid Prism* e *OsciloLab (Milimetrado/Fósforo)*.
- **Paleta Daltônica Okabe-Ito (WCAG AA)** em tema Claro e Escuro, Movimento Reduzido, Leitura em Voz Alta (TTS pt-BR) e escalonamento de fonte.
- **Modo Projetor / Datashow 2.0 (`P`):** oculta barras laterais e exibe controle remoto flutuante com **Cortina de Gabarito (`R`)** e **Ponteiro Laser (`L`)**; impressão inteligente (`@media print`) adaptada para Bancada, Atlas e Folha A4 Docente.
- **Compartilhar Atividade:** gera link direto (`?mode=&lab=&layer=&seq=`) pronto para Google Classroom, Moodle ou WhatsApp.
- **Zero CDN externo · 100% Offline:** fontes WOFF2 locais, ícones SVG embutidos, Service Worker (`sw.js`) com precache core `< 1 MB`, indicador offline discreto, aviso de atualização e CSP estrita no servidor Express.

---

## Como Executar Localmente

```bash
npm install
npm start
# Acesse http://localhost:8080
```

### Scripts de Engenharia & Qualidade

```bash
# Validação estática (sintaxe JS, 0 style="" inline, 0 CDN, integridade do sw.js)
npm run check

# Testes unitários dos motores bioinformáticos, genéticos e invariantes de CSS
npm run test:unit

# Suíte E2E Playwright (Desktop & Mobile + axe-core WCAG AA)
npm test

# QA visual quadro a quadro 2D + 3D (17 grades 3x3 e 2x2 em docs/logs/evidence/v<N>/)
npm run qa:visual

# Suíte E2E dedicada de progressão e fluidez de animações 2D + 3D
npm run test:anim
```

### Logs & Estado do Projeto

- `docs/PROJECT_STATE.md` — Resumo vivo de cold-start (versão atual, mapa de arquitetura, portões e inventário de animações).
- `docs/logs/INDEX.md` e `docs/logs/v<N>.md` — Histórico enxuto de marcos, decisões técnicas, causas-raiz e matriz de evidências visuais 2D+3D.

---

## Arquitetura

- `beta.html` — Aplicação principal (com `<template data-lazy-tpl>` mantendo DOM inicial `< 1.300` nós).
- `assets/js/shared/bioinformatics.js` — Motor bioinformático isomórfico compartilhado entre cliente, Web Worker e API REST (`/api/v1/analyze`).
- `assets/js/beta/` — Controladores modulares ES (`core/`, `workbench/`, estúdios e motores científicos — todos `< 1.250` linhas e 100% cobertos no `sw.js`).
- `assets/style/beta/` — CSS modular com `@layer` e Design Tokens centralizados (`tokens.css`).
- `server.js` — Servidor Express leve com compressão Brotli/Gzip nativa com cache LRU em memória, endpoint `/healthz`, headers de segurança CSP e rate-limit em memória.
