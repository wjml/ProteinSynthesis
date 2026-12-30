# Comparativo Extenso — Versão Original (`/`) vs. Versão Beta 2.0 (`/beta`)

> **Escopo:** Varredura técnica e funcional comparando integralmente a versão clássica ([index.html](file:///c:/Users/willi/Documents/Programming/ProteinSynthesis/index.html), `assets/js/*.js`, `assets/style/*.css`) com a nova versão ([beta.html](file:///c:/Users/willi/Documents/Programming/ProteinSynthesis/beta.html), `assets/js/beta/*.js`, [beta.css](file:///c:/Users/willi/Documents/Programming/ProteinSynthesis/assets/style/beta.css), [bioinformatics.js](file:///c:/Users/willi/Documents/Programming/ProteinSynthesis/src/api/bioinformatics.js)).

---

## 1. Comparativo Quantitativo & Arquitetura

| Métrica | Versão Original (`/`) | Versão Beta 2.0 (`/beta`) | Diferença |
| :--- | :--- | :--- | :--- |
| **HTML** | `index.html`: **2.359 linhas** (`158,0 KB`) | `beta.html`: **796 linhas** (`43,7 KB`) | **-66% linhas** |
| **JavaScript (Client)** | 10 arquivos: **13.204 linhas** (`666,0 KB`) | 5 ES Modules: **2.116 linhas** (`90,7 KB`) | **-84% linhas** |
| **Backend API** | Nenhum (apenas estático) | `src/api/bioinformatics.js`: **273 linhas** (`12,2 KB`) | Novo motor REST |
| **CSS** | 3 arquivos: **6.434 linhas** (`167,2 KB`) | `beta.css`: **780 linhas** (`26,7 KB`) | **-88% linhas** |
| **Total do Código** | **21.997 linhas** (`~991 KB`) | **3.965 linhas** (`~173 KB`) | **-82% código** |
| **Acoplamento JS** | IIFEs via `window.PS` + duplicação em `script.js` (`7.236` linhas) | ES Modules nativos (`import`/`export`), zero globais | Modularização real |
| **Dependências Externas** | Google Fonts, FontAwesome 5.8, SweetAlert2 v8, Formspree | Google Fonts, FontAwesome 5.8 (sem SweetAlert2) | Menor peso e zero conflito modal |

---

## 2. Comparativo Funcional — Módulo a Módulo

| Setor | Versão Original (`/`) | Versão Beta 2.0 (`/beta`) | Quem leva vantagem hoje |
| :--- | :--- | :--- | :--- |
| **Motor Molecular & Fitas** | Fita dupla + RNAm + gaveta lateral com **20 imagens PNG de aminoácidos**; alinhamento de mutações (*Silent, Missense, Nonsense, Stoploss, Frameshift*). | Caixa única de DNA Duplex com **encaixe purina/pirimidina**, **esferas de fosfato + fosfodiéster**, **6 ORFs (+1/+2/+3, -1/-2/-3)** com realinhamento e transcrição reversa, **kDa, pI, carga pH 7.4, GRAVY**, **Hidropatia Kyte-Doolittle (Atual vs WT)**, FASTA e título editável. | **Beta 2.0** (muito superior em rigor bioinformático; Original vence apenas pelas **imagens 2D PNG dos 20 aminoácidos**). |
| **Animações Didáticas** | **Modal do Ribossomo** passo a passo com tRNA/anticódon, **Animação de Replicação Semiconservativa** (Okazaki/Ligase), **Pareamento de bases** animado e **Hélice 3D em CSS**. | Não possui ainda as animações passo a passo de Ribossomo, Replicação ou Hélice 3D. | **Original** (recursos visuais animados únicos). |
| **Roda & Matriz de Códons** | **Roda de Códons em SVG interativa (3 anéis)** + matriz de 64 códons com cores por classe química. | Matriz completa de **64 códons** interativa no Atlas Cap. 3 (sem a Roda SVG circular). | **Original** (pela Roda SVG circular). |
| **CRISPR-Cas9** | Busca por gRNA, NHEJ/HDR e preview diff aplicando direto na fita. | Busca automática `NGG` + **`NAG` opcional**, filtro gRNA, **%GC da região *seed***, alerta **Poly-T**, NHEJ/HDR + Diff aplicando na Bancada. | **Beta 2.0** (mais critérios reais de bioinformática). |
| **Genética Mendeliana** | Monoíbrido, Diíbrido, Dominância (3 tipos), ABO e 4 tipos de Epistasia. | Monoíbrido, Diíbrido (4×4), Dominância (3 tipos), ABO e 4 Epistasias — organizados nas **3 camadas**. | **Empate técnico** (Beta ganha pela organização em camadas). |
| **Heredogramas** | SVG 3 gerações (AD/AR/XR/XD) + modo quiz integrado. | SVG 3 gerações (AD/AR/XR/XD), legenda formal, genótipos/portadores por camada, **probabilidade condicional Bayesiana**, **Modo Diagnóstico** e **Exportação SVG**. | **Beta 2.0** (exportação SVG + Bayes + camadas). |
| **Populações (HW)** | Cálculo por $p$ ou $q^2$, teste $\chi^2$ e gráfico de barras. | Cálculo por $p$ ou $q^2$, $\chi^2$, gráfico Obs vs Esp e **Simulador Monte Carlo (5 réplicas) de Deriva + Seleção Natural ($w_{AA}, w_{Aa}, w_{aa}$)**. | **Beta 2.0** (simulação evolutiva dinâmica). |
| **Cariótipo (Denver)** | 7 condições + não-disjunção Meiose I/II. | **8 condições** (inclui **Cri-du-Chat `del(5p)`**), constrição centromérica `p/q`, Meiose I/II diferenciando **Origem Materna vs Paterna**. | **Beta 2.0** (morfologia `p/q`, `5p-` e origem parental). |
| **Conteúdo Teórico** | Páginas extensas e detalhadas de DNA, RNA, Proteínas, Doenças, Sobre/Tutorial e Feedback (Formspree). | **Atlas Vivo** em 4 capítulos com experimentos *inline* (Chargaff, Splicing, 64 códons, 3 doenças) + **Caderno do Aluno (IndexedDB)**. | **Complementares** (Original tem texto enciclopédico mais longo; Beta tem interatividade *inline* + Caderno). |
| **Quiz / Modo Desafio** | **500+ questões** estáticas em 5 categorias + 3 níveis + geradores dinâmicos + estatísticas completas. | 7 questões base + **geradores dinâmicos infinitos** (64 códons e HW) + **Modo Sobrevivência (3 vidas)** + recorde e stats por eixo. | **Original** no tamanho do banco estático (`500+`); **Beta** na integração de camadas. |
| **Persistência & Docente** | `localStorage` (autosave DNA, tema, recorde) + link `?seq=` + Gerador de Exercícios imprimível/TXT. | **IndexedDB** (Snapshots comparáveis + Caderno do Aluno) + `localStorage` + Gerador A4 + **Exportação de Relatório Científico (`.md`)**. | **Beta 2.0** (Snapshots + Relatório + IndexedDB). |

---

## 3. Vantagens e Desvantagens — Versão Original (`/`)

### Vantagens
1. **Riqueza de animações didáticas:** Única versão com **Modal do Ribossomo**, **Replicação Semiconservativa (Okazaki)**, **Hélice 3D em CSS** e **Roda de Códons SVG circular** — excelentes para aulas introdutórias e ensino médio.
2. **Banco massivo de questões:** Mais de **500 questões** já curadas no `quiz.js`.
3. **Imagens estruturais dos 20 aminoácidos:** A gaveta lateral exibe as fórmulas químicas em PNG (`assets/images/aminoacids/*.png`).
4. **Canal de Feedback e Guia Completo:** Possui páginas dedicadas de *Sobre & Tutorial* (com citação acadêmica) e formulário de *Feedback* (Formspree).
5. **Suíte E2E madura:** Coberta por 9 arquivos `.spec.js` (incluindo regressão visual).

### Desvantagens
1. **Dívida técnica e duplicação severa:** `script.js` (7.236 linhas) duplica código que já foi extraído para `simulator.js` e `quiz.js`, dificultando manutenção.
2. **Monólito de HTML/CSS:** `index.html` tem 2.359 linhas e os 3 CSS somam 6.434 linhas (29 `!important`), além de 48 atributos/handlers inline no HTML.
3. **Sobrecarga cognitiva na navegação:** Barra lateral com 20+ itens misturando leitura estática e simuladores, sem separação de profundidade (iniciante e avançado veem tudo ao mesmo tempo).
4. **Ausência de API e recursos bioinformáticos avançados:** Não possui análise de 6 ORFs, pI/kDa/GRAVY, gráfico Kyte-Doolittle, FASTA multi-linha nem Snapshots em IndexedDB.
5. **Acessibilidade (`axe-core`):** Ainda carrega violações residuais de `color-contrast` e `region`, além de controles `<div role="button">` na sidebar e dependência visual do SweetAlert2 v8.

---

## 4. Vantagens e Desvantagens — Versão Beta 2.0 (`/beta`)

### Vantagens
1. **Arquitetura limpa e leve (-82% de código):** ES Modules nativos, zero `eval()`, zero globais `window.PS`, CSS único de 780 linhas e backend REST desacoplado (`/api/v1/*`) pronto para escalar.
2. **Camadas de Visualização (Básica → Intermediária → Avançada):** Adapta a complexidade científica ao nível do usuário (do estudante iniciante ao uso acadêmico/docente).
3. **Rigor bioinformático superior:** Encaixe purina/pirimidina com esferas de fosfato alinhadas, **6 ORFs** (incluindo reversos `-1/-2/-3` com transcrição complementar), **Inspector Bioquímico** (kDa, pI, carga pH 7.4, GRAVY), **Kyte-Doolittle comparativo** e marcador explícito de `STOP`.
4. **Organização cognitiva superior:** 3 modos claros no topo (**Atlas Vivo**, **Bancada & Estúdio**, **Avaliação & Docente**) com fluxo unificado, **Snapshots** e **Caderno** em IndexedDB.
5. **Acessibilidade e segurança mais limpas:** Sem SweetAlert2, modais nativos (`<dialog>`), manipulação segura via `textContent` (sem XSS por `innerHTML` em entradas do usuário) e zero erros de runtime.

### Desvantagens
1. **Ainda sem as animações visuais do clássico:** Faltam a **Roda de Códons SVG**, o **Modal animado do Ribossomo** e a **Animação de Replicação** dentro do Beta.
2. **Não exibe as imagens químicas dos 20 aminoácidos:** Os cartões mostram código, nome, classe e hidropatia, mas não a fórmula estrutural PNG.
3. **Banco estático de Quiz menor:** Possui 7 questões fixas + geradores dinâmicos (ainda não migrou as 500+ questões do `quiz.js` clássico).
4. **Textos teóricos mais enxutos:** Os 4 capítulos do Atlas Vivo focam em widgets interativos e resumos, sendo menos enciclopédicos que as páginas de texto do Original.
5. **Sem link direto `?seq=` ou formulário de Feedback integrados:** Ainda não lê `?seq=` da URL no carregamento do `/beta` nem possui aba de *Sobre/Feedback*.

---

## 5. Conclusão & Recomendação

- **Hoje, as duas versões se complementam perfeitamente:**
  - A **Versão Original (`/`)** é mais forte em **animações visuais introdutórias** (Ribossomo, Replicação, Hélice 3D, Roda de Códons SVG, imagens dos aminoácidos) e no **banco de 500+ questões**.
  - A **Versão Beta 2.0 (`/beta`)** é amplamente superior em **arquitetura, rigor científico/bioinformático, organização em 3 camadas, ORFs, Hidropatia, Evolução/Deriva, Heredogramas/Cariótipo avançados e manutenibilidade**.
- **Próximo passo ideal caso queira tornar o Beta definitivo:** Migrar para o `/beta` apenas os 4 itens em que o Original ainda vence (**Roda de Códons SVG**, **Animação do Ribossomo/Replicação**, **PNGs dos aminoácidos no clique do cartão** e o **banco de 500+ questões via `/api/v1/quiz`**).
