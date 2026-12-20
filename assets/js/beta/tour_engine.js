/**
 * assets/js/beta/tour_engine.js
 * Motor de Tour Guiado Interativo da ProteinSynthesis 3.0:
 * - Spotlight recortado + Cursor simulado animado com efeito de clique (ripple)
 * - Inclusões e ações reais ao vivo (HbS, mutação base #20, Estúdios 1–4, Labs, Atlas, Avaliação)
 * - Suporte nativo a Top Layer de <dialog> (re-parent automático sobre os Estúdios abertos)
 * - Piloto automático (Play/Pause, velocidade 0.75×/1×/1.5×, Anterior/Próximo, Repetir, Esc)
 * - Respeito integral a prefers-reduced-motion / body.reduce-motion
 */

import { isReducedMotionPreferred } from './settings_modal.js';
import { MODULE_MINI_GUIDES_MAP } from './guides_data.js';
import { $ } from './core/dom_utils.js';

function wait(ms) {
  return new Promise((res) => setTimeout(res, ms));
}

function closeOpenXlDialogs() {
  document.querySelectorAll('dialog.beta-dialog-xl[open]').forEach((d) => d.close());
}

function findSickleBtn() {
  return document.querySelector('#wb-ref-list .ref-item[data-ref-id="sickle"]')
    || [...document.querySelectorAll('#wb-ref-list .ref-item')].find((b) => b.textContent?.includes('Falciforme'));
}

function buildCompleteSteps(ctx) {
  return [
    {
      title: 'Mapa Geral: 3 Setores e 3 Camadas Científicas',
      selector: '.beta-topbar',
      observe: 'No topo ficam os 3 Setores (Atlas Vivo, Bancada, Avaliação) e as 3 Camadas (Básico, Intermediário, Avançado), além da Busca Rápida (Ctrl+K) e Guias.',
      analysis: 'A plataforma adapta a profundidade de vocabulário e controles em tempo real sem perder sua sequência ativa.',
      actionLabel: 'Ajustando para Camada Intermediária na Bancada',
      run: async () => {
        closeOpenXlDialogs();
        await ctx.router.setMode('workbench');
        ctx.router.setLayer('intermediate');
        ctx.router.switchLab('molecular');
      }
    },
    {
      title: 'Edição Direta de Bases na Bancada Molecular',
      selector: '.base-insert-group',
      clickTarget: '.base-insert-btn.base-a',
      observe: 'Observe o cursor clicando em +A, +T e +G: as fitas de DNA, RNAm e Proteína são recalculadas instantaneamente.',
      analysis: 'Cada nucleotídeo inserido segue a polaridade 3\'→5\' do molde para gerar o mRNA complementar 5\'→3\' em tempo real.',
      actionLabel: 'Inserindo bases T, A, C automaticamente',
      run: async ({ moveAndClick }) => {
        const input = $('wb-dna-input');
        if (input) {
          input.value = '';
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
        await moveAndClick(document.querySelector('.base-insert-btn.base-t'));
        await wait(140);
        await moveAndClick(document.querySelector('.base-insert-btn.base-a'));
        await wait(140);
        await moveAndClick(document.querySelector('.base-insert-btn.base-c'));
      }
    },
    {
      title: 'Carregando um Gene Clínico Real (Anemia Falciforme · HbS)',
      selector: '#wb-ref-list',
      observe: 'A coluna esquerda reúne genes clínicos curados (HBB HbS, Beta-Talassemia, CFTR ΔF508 e MT-CO1 mitocondrial).',
      analysis: 'Ao carregar HBB (HbS), a referência original (Wild-Type HbA) fica automaticamente ativada para destacar a mutação patogênica.',
      actionLabel: 'Selecionando HBB · Anemia Falciforme (HbS)',
      run: async ({ moveAndClick }) => {
        await moveAndClick(findSickleBtn());
      }
    },
    {
      title: 'Leitura Integrada: DNA → RNAm → Proteína (WT vs Mutante)',
      selector: '#lab-panel-molecular .tracks-stack',
      observe: 'Note o destaque na posição #20 do DNA (A→T) e na cadeia polipeptídica: Valina (Val) substituindo o Ácido Glutâmico (Glu) original.',
      analysis: 'A troca de um único nucleotídeo (c.20A>T) converte um resíduo hidrofílico (Glu, −3,5) em hidrofóbico (Val, +4,2), causando polimerização da hemoglobina.',
      actionLabel: 'Inspecionando trilhas sincronizadas'
    },
    {
      title: 'Mutação Ao Vivo: Curando HbS → HbA na Base #20',
      selector: '#wb-duplex-grid .bp-col:nth-child(20)',
      observe: 'Acompanhe o cursor clicando diretamente na base #20 destacada para restaurar o alelo normal (HbA).',
      analysis: 'Ao reverter a base #20, o códon volta para GAG (Glu), a marca de mutação desaparece e a missão prática "Cure a Anemia Falciforme" é concluída.',
      actionLabel: 'Revertendo a base #20 (HbS → HbA) ao vivo',
      run: async ({ moveAndClick }) => {
        const col20 = document.querySelector('#wb-duplex-grid .bp-col:nth-child(20)');
        if (col20) {
          col20.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'center' });
          await wait(180);
          for (let i = 0; i < 4; i++) {
            if ($('wb-missions-list')?.querySelector('[data-mission="hbs_cure"].is-done')) break;
            await moveAndClick(col20);
            await wait(120);
          }
        }
      }
    },
    {
      title: 'Inspector Bioquímico & 16 Missões Práticas',
      selector: '#wb-inspector-aside',
      observe: 'No painel lateral direito, acompanhe Bases (nt), Resíduos (aa), GC%, composição química e o progresso nas 16 Missões Práticas.',
      analysis: 'O Inspector atualiza todas as propriedades físico-químicas em paralelo e permanece estável enquanto você navega pelos módulos.',
      actionLabel: 'Conferindo métricas e missões no Inspector',
      run: async () => {
        if (document.querySelector('#view-workbench .workbench-grid.is-inspector-collapsed')) {
          $('wb-inspector-expand-btn')?.click();
        }
      }
    },
    {
      title: 'Estúdio 1: Replicação Semiconservativa do DNA',
      selector: '#repl-track-frame',
      observe: 'Observe a abertura da forquilha Y: a Fita Líder cresce contínua (5\'→3\') enquanto a Fita Tardia sintetiza fragmentos de Okazaki.',
      analysis: 'No painel direito você alterna Procarioto (E. coli) vs Eucarioto (Humana) sem deslocar o cabeçalho do estúdio.',
      actionLabel: 'Abrindo Replicação e avançando passos da forquilha',
      run: async ({ moveAndClick, syncHost }) => {
        await ctx.studios.openReplication();
        syncHost();
        await wait(240);
        await moveAndClick($('repl-step-btn'));
        await wait(180);
        await moveAndClick($('repl-step-btn'));
      }
    },
    {
      title: 'Estúdio 2: Transcrição & Splicing (Pré-RNAm → Maduro)',
      selector: '#tx-svg-wrap',
      observe: 'A RNA Pol II abre a bolha (~12 pb) no B-DNA 3D e sintetiza o pré-RNAm que depois recebe Cap 5\', Splicing (GU–A–AG) e Poli-A.',
      analysis: 'Use o painel direito para alternar Eucarioto/Procarioto, Splicing Alternativo (pular Éxon 2) ou o Modo Cirurgião.',
      actionLabel: 'Alternando para Transcrição & avançando etapas',
      run: async ({ moveAndClick, syncHost }) => {
        await ctx.studios.openTranscription();
        syncHost();
        await wait(240);
        await moveAndClick($('tx-step-btn'));
        await wait(180);
        await moveAndClick($('tx-step-btn'));
      }
    },
    {
      title: 'Estúdio 3: Tradução no Ribossomo (Sítios E–P–A)',
      selector: '#ribo-svg-wrap',
      observe: 'Veja o mRNA deslizando 5\'→3\' pelos sítios E, P e A enquanto tRNAs entregam aminoácidos formando a cadeia nascente.',
      analysis: 'O HUD lateral exibe pareamento Estrito vs Wobble na 3ª base, o fator ativo e permite ativar o Desafio tRNA e Modo Polissomo.',
      actionLabel: 'Abrindo Tradução & avançando códons no Ribossomo',
      run: async ({ moveAndClick, syncHost }) => {
        await ctx.studios.openRibosome();
        syncHost();
        await wait(240);
        await moveAndClick($('ribo-step-btn'));
      }
    },
    {
      title: 'Estúdio 4: Estrutura Polipeptídica (1ª a 4ª Ordem)',
      selector: '.prot-stage-wrap',
      observe: 'As 4 abas percorrem da sequência covalente (1ª) até α-hélice/folha-β (2ª), desnaturação de Anfinsen (3ª) e subunidades (4ª).',
      analysis: 'Na 4ª ordem da Hemoglobina α₂β₂, você compara HbA solúvel vs HbS polimerizada sob hipóxia.',
      actionLabel: 'Abrindo Estrutura 4ª Ordem (Quaternária)',
      run: async ({ moveAndClick, syncHost }) => {
        await ctx.studios.openProtein(4);
        syncHost();
        await wait(240);
        await moveAndClick(document.querySelector('#prot-level-tabs [data-prot-level="4"]'));
      }
    },
    {
      title: 'Editor Genômico CRISPR-Cas9 / Cas12a',
      selector: '#lab-panel-crispr .beta-card',
      observe: 'Fechamos os Estúdios, ativamos a Camada Avançada e mapeamos alvos PAM (5\'-NGG-3\') em ambas as fitas (+ e −).',
      analysis: 'Você pode comparar reparo NHEJ vs HDR (template doador) e simular edição de bases sem quebra dupla (CBE/ABE).',
      actionLabel: 'Buscando sítios PAM reais na sequência ativa',
      run: async ({ moveAndClick, syncHost }) => {
        closeOpenXlDialogs();
        syncHost();
        ctx.router.setLayer('advanced');
        const curLen = String($('wb-dna-input')?.value || '').replace(/[^ATCGU]/gi, '').length;
        if (curLen < 30) {
          const extBtn = document.querySelector('#wb-ref-list .ref-item[data-ref-id="hbb_crispr"]');
          if (extBtn) {
            extBtn.click();
            await wait(140);
          }
        }
        await ctx.ensureLabMounted?.('crispr');
        ctx.router.switchLab('crispr');
        await wait(160);
        await moveAndClick($('crispr-scan-btn'));
      }
    },
    {
      title: 'Genética Mendeliana: Ligação Gênica & Crossing-Over',
      selector: '#lab-panel-mendel .beta-card',
      observe: 'Na sub-aba Ligação (cM), observe as cromátides haploides e as barras de frequência mudando proporcionalmente à taxa r.',
      analysis: 'Quando r aumenta de 0,10 para 0,35, os gametas recombinantes crescem e as distâncias Haldane/Kosambi são recalculadas.',
      actionLabel: 'Abrindo Ligação (cM) e variando recombinação r',
      run: async ({ moveAndClick }) => {
        await ctx.ensureLabMounted?.('mendel');
        ctx.router.switchLab('mendel');
        await wait(140);
        await moveAndClick(document.querySelector('#mendel-mode-tabs [data-mendel-tab="linkage"]'));
        await wait(120);
        const slider = $('link-r');
        if (slider) {
          slider.value = '0.35';
          slider.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
    },
    {
      title: 'Populações: Hardy-Weinberg, Seleção & Deriva (Monte Carlo)',
      selector: '#hw-drift-chart',
      observe: 'Cinco réplicas estocásticas oscilam ao redor da trajetória determinística tracejada ao longo de 50 gerações.',
      analysis: 'Reduzir Nₑ ou ativar Gargalo amplia a deriva genética; o botão PNG exporta o gráfico pronto para relatórios.',
      actionLabel: 'Executando simulação Monte Carlo de Deriva & Seleção',
      run: async ({ moveAndClick }) => {
        await ctx.ensureLabMounted?.('popgen');
        ctx.router.switchLab('popgen');
        await wait(150);
        await moveAndClick($('hw-drift-btn'));
      }
    },
    {
      title: 'Diagnóstico Molecular: Primers SantaLucia & Gel RFLP UV',
      selector: '#gel-svg-host',
      observe: 'O amplicon clínico HBB (294 pb) digerido com DdeI diferencia claramente HbA (175 + 119 pb), HbS (294 pb) e Heterozigoto.',
      analysis: 'Os parâmetros de [Na⁺] e [Mg²⁺] alimentam a termodinâmica Nearest-Neighbor (SantaLucia & Hicks, 2004).',
      actionLabel: 'Carregando amplicon diagnóstico HBB (294 pb)',
      run: async ({ moveAndClick }) => {
        await ctx.ensureLabMounted?.('research');
        ctx.router.switchLab('research');
        await wait(160);
        await moveAndClick($('pcr-load-hbb294-btn'));
      }
    },
    {
      title: 'Atlas Vivo: 11 Capítulos Interativos & Caderno Offline',
      selector: '#atlas-dogma-svg',
      observe: 'No Cap. 1, dar duplo clique em qualquer etapa do Dogma Central abre o Estúdio correspondente; à direita ficam suas anotações e capítulos pendentes.',
      analysis: 'O Atlas salva automaticamente onde você parou e oferece leitura em voz alta (TTS pt-BR) e Flashcards SRS.',
      actionLabel: 'Abrindo o Atlas Vivo (Cap. 1)',
      run: async () => {
        await ctx.router.setMode('atlas');
        await wait(200);
      }
    },
    {
      title: 'Avaliação, Simulado ENEM & Meu Progresso',
      selector: '#eval-tab-progress .beta-card',
      observe: 'Aqui ficam o Radar de Maestria (exportável em PNG/.md), as 16 medalhas clicáveis de Missões Práticas e o Simulado ENEM com filtro de erros.',
      analysis: 'Tour concluído! A qualquer momento, clique em "Guias" no topo ou no botão "Guia" de qualquer módulo para rever conceitos ou iniciar um Mini-Tour.',
      actionLabel: 'Abrindo Meu Progresso na Avaliação',
      run: async ({ moveAndClick }) => {
        await ctx.router.setMode('evaluation');
        await wait(200);
        await moveAndClick(document.querySelector('#eval-hub-tabs [data-eval-tab="progress"]'));
      }
    }
  ];
}

function buildEssentialSteps(ctx) {
  const full = buildCompleteSteps(ctx);
  // 8 passos essenciais (EM / ENEM / Camada Básica)
  return [
    {
      ...full[0],
      title: 'Bem-vindo! 3 Setores e Camada Básica',
      actionLabel: 'Ativando a Camada Básica na Bancada',
      run: async () => {
        closeOpenXlDialogs();
        await ctx.router.setMode('workbench');
        ctx.router.setLayer('basic');
        ctx.router.switchLab('molecular');
      }
    },
    full[2], // Carregar HbS
    full[3], // Ler DNA -> mRNA -> Proteína
    full[4], // Mutar base #20 (curar HbS)
    full[6], // Estúdio de Replicação
    full[9], // Estúdio de Estrutura 4ª Ordem
    {
      ...full[14],
      run: async ({ syncHost }) => {
        closeOpenXlDialogs();
        syncHost();
        await ctx.router.setMode('atlas');
        await wait(200);
      }
    },
    full[15] // Avaliação & Meu Progresso
  ];
}

function buildResearchSteps(ctx) {
  const full = buildCompleteSteps(ctx);
  return [
    {
      title: 'Camada Avançada: Bancada de Pesquisa & ORFs',
      selector: '.wb-actions-bar',
      observe: 'Na Camada Avançada, você ganha entrada 5\'→3\' (NCBI), Código Mitocondrial (#2), 6 quadros de leitura (ORFs) e Hidropatia Kyte-Doolittle.',
      analysis: 'Carregamos HBB para alimentar imediatamente CRISPR, PCR-RFLP e os estúdios.',
      actionLabel: 'Ativando Camada Avançada + HBB (HbS)',
      run: async ({ moveAndClick }) => {
        closeOpenXlDialogs();
        await ctx.router.setMode('workbench');
        ctx.router.setLayer('advanced');
        ctx.router.switchLab('molecular');
        await moveAndClick(findSickleBtn());
      }
    },
    full[10], // CRISPR-Cas9
    full[13], // Diagnóstico Molecular PCR-RFLP
    {
      title: 'Regulação Gênica, Reparo/PARPi & NMD',
      selector: '#operon-svg-host',
      observe: 'Controle glicose, lactose, genótipo lac (incl. merodiploides cis/trans) e atenuação trpL com predição POE antes de revelar.',
      analysis: 'As sub-abas cobrem letalidade sintética BRCA×PARPi, imprinting 15q e regra dos 50–55 nt de NMD.',
      actionLabel: 'Abrindo Regulação, Epigenética & NMD',
      run: async () => {
        await ctx.ensureLabMounted?.('regulation');
        ctx.router.switchLab('regulation');
        await wait(160);
      }
    },
    {
      title: 'Genômica Clínica: Farmacogenética CPIC & VCF 4.2',
      selector: '#lab-panel-clinical .beta-card',
      observe: 'Calcule Activity Score e conduta CPIC (CYP2D6, SLCO1B1, CYP2C9/VKORC1, DPYD) ou inspecione VAF e artefatos no Mini-NGS VCF 4.2.',
      analysis: 'Integra genética molecular diretamente à tomada de decisão terapêutica em medicina de precisão.',
      actionLabel: 'Abrindo Genômica Clínica & NGS',
      run: async () => {
        await ctx.ensureLabMounted?.('clinical');
        ctx.router.switchLab('clinical');
        await wait(160);
      }
    },
    full[12], // PopGen Deriva
    full[11], // Mendel Ligação cM
    full[15]  // Meu Progresso & Exportações
  ];
}

function buildModuleSteps(ctx, moduleId = 'molecular') {
  const g = MODULE_MINI_GUIDES_MAP[moduleId] || MODULE_MINI_GUIDES_MAP.molecular;
  const isStudio = moduleId.startsWith('studio_');
  const isSector = moduleId.startsWith('sector_');
  const targetSel = isStudio
    ? (moduleId === 'studio_replication' ? '#repl-track-frame'
      : moduleId === 'studio_transcription' ? '#tx-svg-wrap'
      : moduleId === 'studio_ribosome' ? '#ribo-svg-wrap' : '.prot-stage-wrap')
    : isSector
      ? (moduleId === 'sector_atlas' ? '#atlas-dogma-svg'
        : moduleId === 'sector_evaluation' ? '#eval-hub-tabs' : '#lab-panel-molecular .tracks-stack')
      : `#lab-panel-${moduleId} .beta-card`;

  const ctrlSel = isStudio
    ? '.studio-side-panel'
    : isSector
      ? (moduleId === 'sector_atlas' ? '#atlas-chapter-tabs'
        : moduleId === 'sector_evaluation' ? '#eval-hub-tabs' : '.wb-actions-bar')
      : `#lab-panel-${moduleId} .popgen-controls, #lab-panel-${moduleId} .mendel-controls, #lab-panel-${moduleId} .crispr-controls, #lab-panel-${moduleId} .pedigree-controls, #lab-panel-${moduleId} .karyo-controls, #lab-panel-${moduleId} #research-mode-tabs, #lab-panel-${moduleId} #reg-mode-tabs, #lab-panel-${moduleId} #clin-mode-tabs, #lab-panel-${moduleId} .dogma-controls-bar, #lab-panel-${moduleId} .lab-controls-pane, #lab-panel-${moduleId} .wb-actions-bar`;

  return [
    {
      title: `Mini-Tour · ${g.title}`,
      selector: targetSel,
      observe: g.purpose,
      analysis: g.observe[0] || g.subtitle,
      actionLabel: `Preparando ${g.title}`,
      run: async ({ syncHost }) => {
        if (isStudio) {
          if (moduleId === 'studio_replication') await ctx.studios.openReplication();
          else if (moduleId === 'studio_transcription') await ctx.studios.openTranscription();
          else if (moduleId === 'studio_ribosome') await ctx.studios.openRibosome();
          else await ctx.studios.openProtein(1);
          await wait(220);
          syncHost();
        } else if (moduleId === 'sector_atlas') {
          closeOpenXlDialogs();
          syncHost();
          await ctx.router.setMode('atlas');
        } else if (moduleId === 'sector_evaluation') {
          closeOpenXlDialogs();
          syncHost();
          await ctx.router.setMode('evaluation');
        } else {
          closeOpenXlDialogs();
          syncHost();
          await ctx.router.setMode('workbench');
          if (['research', 'regulation', 'clinical'].includes(moduleId)) ctx.router.setLayer('advanced');
          const labId = moduleId === 'sector_workbench' ? 'molecular' : moduleId;
          await ctx.ensureLabMounted?.(labId);
          ctx.router.switchLab(labId);
        }
      }
    },
    {
      title: 'Controles & Parâmetros Principais',
      selector: ctrlSel,
      observe: g.controls.slice(0, 2).map((c) => `${c.name}: ${c.desc}`).join(' '),
      analysis: g.observe[1] || g.observe[0],
      actionLabel: 'Destacando controles-chave do módulo'
    },
    {
      title: `O Que Analisar · ${g.experiment.title}`,
      selector: targetSel,
      observe: g.experiment.steps.join(' '),
      analysis: g.observe[2] || g.observe[0],
      actionLabel: 'Mini-Tour concluído! Agora experimente livremente.'
    }
  ];
}

export const TOUR_STEP_BUILDERS = {
  complete: buildCompleteSteps,
  essential: buildEssentialSteps,
  research: buildResearchSteps,
  module: buildModuleSteps
};

export function createTourEngine(ctx) {
  let root = null;
  let spotlightEl = null;
  let cursorEl = null;
  let rippleEl = null;
  let cardEl = null;
  let steps = [];
  let idx = 0;
  let trackLabel = '';
  let running = false;
  let playing = true;
  let speed = 1;
  let autoTimer = 0;
  let runSeq = 0;
  let cursorPos = { x: 240, y: 180 };

  const clearAutoTimer = () => {
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = 0;
    }
  };

  const syncHost = () => {
    if (!root) return;
    const openDlg = document.querySelector('dialog.beta-dialog-xl[open]');
    const targetParent = openDlg || document.body;
    if (root.parentElement !== targetParent) {
      targetParent.appendChild(root);
    }
  };

  const getTargetEl = (sel) => {
    if (!sel) return null;
    const openDlg = document.querySelector('dialog.beta-dialog-xl[open]');
    const scope = openDlg || document;
    const el = scope.querySelector(sel) || document.querySelector(sel);
    return el && el.offsetParent !== null ? el : null;
  };

  const positionSpotlightAndCard = (sel) => {
    if (!root || !spotlightEl || !cardEl) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const target = getTargetEl(sel);

    let r = { left: vw * 0.25, top: vh * 0.25, width: vw * 0.5, height: 120, right: vw * 0.75, bottom: vh * 0.25 + 120 };
    if (target) {
      const tr = target.getBoundingClientRect();
      if (tr.width > 4 && tr.height > 4) {
        const pad = 6;
        r = {
          left: Math.max(4, tr.left - pad),
          top: Math.max(4, tr.top - pad),
          width: Math.min(vw - 8, tr.width + pad * 2),
          height: Math.min(vh - 8, tr.height + pad * 2)
        };
        r.right = r.left + r.width;
        r.bottom = r.top + r.height;
      }
    }

    spotlightEl.style.left = `${Math.round(r.left)}px`;
    spotlightEl.style.top = `${Math.round(r.top)}px`;
    spotlightEl.style.width = `${Math.round(r.width)}px`;
    spotlightEl.style.height = `${Math.round(r.height)}px`;

    // Posiciona o card sem cobrir o alvo
    const cardW = Math.min(410, vw - 24);
    const cardH = Math.min(cardEl.offsetHeight || 280, vh - 24);
    const margin = 14;
    let cx = Math.min(Math.max(margin, r.left), vw - cardW - margin);
    let cy = r.bottom + margin;
    if (cy + cardH > vh - margin) {
      if (r.top - cardH - margin >= margin) {
        cy = r.top - cardH - margin;
      } else if (vw - r.right - margin >= cardW) {
        cx = r.right + margin;
        cy = Math.max(margin, Math.min(r.top, vh - cardH - margin));
      } else if (r.left - cardW - margin >= margin) {
        cx = r.left - cardW - margin;
        cy = Math.max(margin, Math.min(r.top, vh - cardH - margin));
      } else {
        cy = vh - cardH - margin;
        cx = vw - cardW - margin;
      }
    }
    cardEl.style.left = `${Math.round(Math.max(margin, Math.min(cx, vw - cardW - margin)))}px`;
    cardEl.style.top = `${Math.round(Math.max(margin, Math.min(cy, vh - cardH - margin)))}px`;
  };

  const moveCursorTo = async (el) => {
    if (!cursorEl || !el || el.offsetParent === null) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    cursorPos = { x: Math.round(rect.left + rect.width * 0.5), y: Math.round(rect.top + rect.height * 0.5) };
    cursorEl.hidden = false;
    cursorEl.style.transform = `translate3d(${cursorPos.x}px, ${cursorPos.y}px, 0)`;
    const reduced = isReducedMotionPreferred();
    await wait(reduced ? 40 : Math.round(460 / speed));
  };

  const moveAndClick = async (el) => {
    if (!el) return;
    el.scrollIntoView?.({ behavior: isReducedMotionPreferred() ? 'auto' : 'smooth', block: 'nearest', inline: 'nearest' });
    await wait(80);
    await moveCursorTo(el);
    if (cursorEl && rippleEl && !isReducedMotionPreferred()) {
      cursorEl.classList.add('is-clicking');
      rippleEl.classList.remove('is-pop');
      void rippleEl.offsetWidth;
      rippleEl.classList.add('is-pop');
      await wait(Math.round(200 / speed));
      cursorEl.classList.remove('is-clicking');
    }
    el.click?.();
    await wait(Math.round(140 / speed));
  };

  const scheduleNext = (seq) => {
    clearAutoTimer();
    if (!running || !playing || seq !== runSeq) return;
    if (idx >= steps.length - 1) {
      playing = false;
      updateCardControls();
      return;
    }
    const baseMs = 5200;
    autoTimer = setTimeout(() => {
      if (running && playing && seq === runSeq) goToStep(idx + 1);
    }, Math.round(baseMs / speed));
  };

  const updateCardControls = () => {
    if (!cardEl) return;
    const playBtn = cardEl.querySelector('[data-tour-act="play"]');
    const prevBtn = cardEl.querySelector('[data-tour-act="prev"]');
    const nextBtn = cardEl.querySelector('[data-tour-act="next"]');
    if (playBtn) {
      playBtn.textContent = playing ? '⏸ Pausar' : '▶ Piloto Automático';
      playBtn.setAttribute('aria-pressed', String(playing));
    }
    if (prevBtn) prevBtn.disabled = idx <= 0;
    if (nextBtn) nextBtn.textContent = idx >= steps.length - 1 ? 'Concluir ✓' : 'Próximo →';
  };

  const goToStep = async (nextIdx) => {
    if (!running) return;
    if (nextIdx >= steps.length) {
      stop();
      return;
    }
    clearAutoTimer();
    idx = Math.max(0, Math.min(nextIdx, steps.length - 1));
    const seq = ++runSeq;
    const step = steps[idx];

    // Atualiza conteúdo do card imediatamente
    cardEl.querySelector('.ps-tour-track').textContent = trackLabel;
    cardEl.querySelector('.ps-tour-counter').textContent = `Passo ${idx + 1} / ${steps.length}`;
    cardEl.querySelector('.ps-tour-prog-fill').style.width = `${Math.round(((idx + 1) / steps.length) * 100)}%`;
    cardEl.querySelector('.ps-tour-title').textContent = step.title;
    cardEl.querySelector('.ps-tour-observe-txt').textContent = step.observe;
    cardEl.querySelector('.ps-tour-analysis-txt').textContent = step.analysis;
    const statusEl = cardEl.querySelector('.ps-tour-status');
    statusEl.textContent = step.run ? `● ${step.actionLabel || 'Executando demonstração...'}` : `✓ ${step.actionLabel || 'Pronto para inspeção'}`;
    updateCardControls();

    if (step.run) {
      try {
        await step.run({ moveAndClick, moveCursorTo, syncHost });
      } catch {
        // Mantém o tour estável mesmo se um controle estiver indisponível
      }
    }
    if (!running || seq !== runSeq) return;

    syncHost();
    const target = getTargetEl(step.selector);
    target?.scrollIntoView?.({ behavior: isReducedMotionPreferred() ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
    await wait(isReducedMotionPreferred() ? 40 : 180);
    if (!running || seq !== runSeq) return;

    positionSpotlightAndCard(step.selector);
    if (target) await moveCursorTo(target);
    if (!running || seq !== runSeq) return;

    statusEl.textContent = `✓ ${step.actionLabel || 'Etapa concluída'}`;
    positionSpotlightAndCard(step.selector);
    scheduleNext(seq);
  };

  const onResizeOrScroll = () => {
    if (!running || !steps[idx]) return;
    positionSpotlightAndCard(steps[idx].selector);
  };

  const onKeyDown = (e) => {
    if (!running) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      stop();
      return;
    }
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToStep(idx + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (idx > 0) goToStep(idx - 1);
    } else if (e.key === ' ') {
      e.preventDefault();
      playing = !playing;
      updateCardControls();
      if (playing) scheduleNext(runSeq);
      else clearAutoTimer();
    }
  };

  const mountOverlay = () => {
    if (root) return;
    root = document.createElement('div');
    root.id = 'ps-tour-root';
    root.className = 'ps-tour-root';

    spotlightEl = document.createElement('div');
    spotlightEl.className = 'ps-tour-spotlight';
    spotlightEl.setAttribute('aria-hidden', 'true');

    cursorEl = document.createElement('div');
    cursorEl.className = 'ps-tour-cursor';
    cursorEl.setAttribute('aria-hidden', 'true');
    cursorEl.hidden = true;
    cursorEl.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3l7.2 17.5 2.6-6.2 6.2-2.6L4 3z" fill="currentColor" stroke="var(--surface)" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    rippleEl = document.createElement('span');
    rippleEl.className = 'ps-tour-ripple';
    cursorEl.appendChild(rippleEl);

    cardEl = document.createElement('section');
    cardEl.className = 'ps-tour-card';
    cardEl.setAttribute('role', 'dialog');
    cardEl.setAttribute('aria-label', 'Tour Guiado Interativo');
    cardEl.setAttribute('aria-live', 'polite');
    cardEl.setAttribute('tabindex', '-1');
    cardEl.innerHTML = `
      <div class="ps-tour-head">
        <span class="badge mono ps-tour-track"></span>
        <span class="orf-frame-badge mono ps-tour-counter"></span>
        <button type="button" class="beta-btn-mini ps-tour-close" data-tour-act="stop" aria-label="Sair do Tour (Esc)">✕</button>
      </div>
      <div class="ps-tour-prog-track" aria-hidden="true"><div class="ps-tour-prog-fill"></div></div>
      <h4 class="ps-tour-title"></h4>
      <div class="ps-tour-box is-observe">
        <strong>O que observar agora:</strong>
        <p class="ps-tour-observe-txt"></p>
      </div>
      <div class="ps-tour-box is-analysis">
        <strong>Análise científica:</strong>
        <p class="ps-tour-analysis-txt"></p>
      </div>
      <div class="ps-tour-status mono"></div>
      <div class="ps-tour-controls">
        <button type="button" class="beta-btn-primary" data-tour-act="play" aria-pressed="true">⏸ Pausar</button>
        <button type="button" class="beta-btn-mini" data-tour-act="prev">← Anterior</button>
        <button type="button" class="beta-btn-mini" data-tour-act="next">Próximo →</button>
        <button type="button" class="beta-btn-mini" data-tour-act="replay" title="Repetir ação desta etapa">↻</button>
        <label class="ps-tour-speed-wrap">
          <span class="sr-only">Velocidade do Tour</span>
          <select class="ps-tour-speed" aria-label="Velocidade do Tour Interativo">
            <option value="0.75">0.75×</option>
            <option value="1" selected>1×</option>
            <option value="1.5">1.5×</option>
          </select>
        </label>
      </div>
    `;

    cardEl.addEventListener('click', (e) => {
      const act = e.target.closest?.('[data-tour-act]')?.dataset.tourAct;
      if (!act) return;
      if (act === 'stop') stop();
      else if (act === 'prev' && idx > 0) goToStep(idx - 1);
      else if (act === 'next') goToStep(idx + 1);
      else if (act === 'replay') goToStep(idx);
      else if (act === 'play') {
        playing = !playing;
        updateCardControls();
        if (playing) scheduleNext(runSeq);
        else clearAutoTimer();
      }
    });
    cardEl.querySelector('.ps-tour-speed')?.addEventListener('change', (e) => {
      speed = Number(e.target.value) || 1;
      if (playing) scheduleNext(runSeq);
    });

    root.append(spotlightEl, cursorEl, cardEl);
    syncHost();
    window.addEventListener('resize', onResizeOrScroll, { passive: true });
    window.addEventListener('scroll', onResizeOrScroll, { passive: true, capture: true });
    document.addEventListener('keydown', onKeyDown, true);
    requestAnimationFrame(() => {
      try { (cardEl?.querySelector('.ps-tour-close') || cardEl)?.focus({ preventScroll: true }); } catch { /* noop */ }
    });
  };

  let prevFocusEl = null;

  const stop = ({ restore = true } = {}) => {
    clearAutoTimer();
    runSeq++;
    running = false;
    window.removeEventListener('resize', onResizeOrScroll);
    window.removeEventListener('scroll', onResizeOrScroll, true);
    document.removeEventListener('keydown', onKeyDown, true);
    root?.remove();
    root = null;
    spotlightEl = null;
    cursorEl = null;
    rippleEl = null;
    cardEl = null;
    if (restore && prevFocusEl && prevFocusEl.isConnected && prevFocusEl.getClientRects?.().length) {
      const target = prevFocusEl;
      prevFocusEl = null;
      requestAnimationFrame(() => {
        try { target.focus({ preventScroll: true }); } catch { /* noop */ }
      });
    } else if (restore) {
      prevFocusEl = null;
    }
    if (restore && savedWorkbench && savedWorkbench.dna) {
      const snap = savedWorkbench;
      savedWorkbench = null;
      const codingEl = $('wb-coding-mode');
      const codeEl = $('wb-genetic-code');
      const wtEl = $('wb-compare-wt');
      const inpEl = $('wb-dna-input');
      if (codingEl) codingEl.checked = snap.coding;
      if (codeEl) codeEl.value = snap.geneticCode;
      if (wtEl) wtEl.checked = snap.compareWt;
      if (inpEl) {
        inpEl.value = snap.dna;
        inpEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } else if (restore) {
      savedWorkbench = null;
    }
  };

  let savedWorkbench = null;

  const start = (trackId = 'complete', moduleId = 'molecular') => {
    if (!prevFocusEl && typeof document !== 'undefined' && document.activeElement && document.activeElement !== document.body) {
      prevFocusEl = document.activeElement;
    }
    if (!savedWorkbench) {
      const inpEl = $('wb-dna-input');
      const curDna = inpEl?.value?.trim() || '';
      if (curDna) {
        savedWorkbench = {
          dna: inpEl.value,
          coding: Boolean($('wb-coding-mode')?.checked),
          geneticCode: $('wb-genetic-code')?.value || 'standard',
          compareWt: Boolean($('wb-compare-wt')?.checked),
          layer: document.body?.getAttribute('data-layer') || 'intermediate'
        };
      }
    }
    stop({ restore: false });
    const builder = TOUR_STEP_BUILDERS[trackId] || TOUR_STEP_BUILDERS.complete;
    steps = builder(ctx, moduleId);
    if (!steps.length) return;
    trackLabel = trackId === 'essential' ? 'Roteiro Essencial'
      : trackId === 'research' ? 'Pesquisa & Clínica'
      : trackId === 'module' ? 'Mini-Tour Contextual'
      : 'Tour Completo';
    running = true;
    playing = true;
    idx = 0;
    mountOverlay();
    goToStep(0);
  };

  return {
    start,
    stop,
    isRunning: () => running,
    getState: () => ({ running, playing, idx, total: steps.length, trackLabel })
  };
}
