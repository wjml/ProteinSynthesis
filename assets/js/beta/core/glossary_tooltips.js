/**
 * assets/js/beta/core/glossary_tooltips.js
 * Tooltips acessíveis de glossário (hover, focus e clique) para termos [data-glossary].
 */

export const BASIC_GLOSSARY = {
  dna_template: { title: 'Fita Molde de DNA (3′→5′)', def: 'Lida pela RNA Polimerase de 3′ para 5′ para fabricar o RNAm complementar (A→U, T→A, C→G, G→C).' },
  mrna: { title: 'RNA Mensageiro (5′→3′)', def: 'Mensageiro que leva a receita do gene do núcleo até os ribossomos no citoplasma, onde cada trinca é um códon.' },
  polypeptide: { title: 'Cadeia Polipeptídica (Proteína)', def: 'Sequência de aminoácidos unidos por ligações peptídicas que se dobra em 3D para executar uma função celular.' },
  polarity: { title: 'Direção das Pontas (5′ e 3′)', def: 'Indica o sentido químico da fita: 5′ começa no fosfato e 3′ termina na hidroxila livre onde novos nucleotídeos entram.' },
  protein_dir: { title: 'Sentido da Proteína (N→C)', def: 'A tradução começa sempre na ponta Amino-terminal (N) com Metionina e termina na ponta Carboxi-terminal (C).' },
  codon: { title: 'Códon (Trinca do RNAm)', def: 'Grupo de 3 bases seguidas do RNAm que especifica 1 aminoácido ou sinal de parada (UAA, UAG, UGA).' },
  orf: { title: 'Quadro Aberto de Leitura (ORF)', def: 'Trecho codificante que vai do códon de início AUG até o primeiro códon STOP sem interrupções no mesmo quadro.' },
  hbs: { title: 'Variante HbS (Anemia Falciforme)', def: 'Troca pontual A→T (p.Glu7Val) na beta-globina que cria placa apolar externa e polimeriza em fibras sob baixo O₂.' },
  exon: { title: 'Éxon (Trecho Mantido)', def: 'Região codificante ou reguladora preservada após o splicing para compor o RNAm maduro.' },
  intron: { title: 'Íntron (Trecho Recortado)', def: 'Segmento não codificante removido do pré-RNAm pelo spliceossomo em forma de laço (lariat).' },
  trna: { title: 'RNA Transportador (tRNA)', def: 'Adaptador molecular em L: traz o anticódon na base para parear ao códon e carrega o aminoácido correspondente no topo 3′.' },
  pam: { title: 'Motivo PAM (Protospacer Adjacent Motif)', def: 'Sequência curta adjacente ao alvo (ex.: 5′-NGG-3′ em SpCas9, 5′-TTTV-3′ em Cas12a) obrigatória para a nuclease abrir o DNA.' },
  vaf: { title: 'VAF (Variant Allele Fraction)', def: 'Fração de leituras NGS contendo o alelo alternativo (AD/DP). Germinativa heterozigota ≈ 50%; homozigota ≈ 100%.' },
  nmd: { title: 'NMD (Nonsense-Mediated Decay)', def: 'Vigilância celular que degrada RNAm com códon de parada prematuro (PTC) ≥50–55 nt antes da última junção éxon-éxon (EJC).' },
  gravy: { title: 'Índice GRAVY (Kyte-Doolittle)', def: 'Média de hidropatia da proteína: valores positivos indicam caráter hidrofóbico (ex.: transmembrana); negativos indicam proteína solúvel/hidrofílica.' },
  pi: { title: 'Ponto Isoelétrico (pI)', def: 'pH no qual a carga elétrica líquida da proteína é zero (solubilidade mínima; migração nula em focalização isoelétrica).' },
  iscn: { title: 'Nomenclatura ISCN (Cariótipo)', def: 'Padrão internacional de citogenética clínica (ex.: 46,XX; 47,XY,+21; 46,XY,t(9;22)(q34;q11)).' }
};

export function initGlossaryTooltips() {
  const tip = document.getElementById('beta-glossary-tip');
  if (!tip) return;
  const atlasLookup = new Map();
  let atlasLookupLoaded = false;
  let atlasLookupPromise = null;
  const ensureAtlasLookup = () => {
    if (atlasLookupLoaded) return Promise.resolve(atlasLookup);
    atlasLookupPromise ||= import('../atlas_extras.js')
      .then((m) => {
        Object.values(m.ATLAS_GLOSSARY || {}).forEach((arr) => {
          (arr || []).forEach((g) => {
            if (g?.term) atlasLookup.set(g.term.toLowerCase(), { title: g.term, def: g.def });
          });
        });
        atlasLookupLoaded = true;
        return atlasLookup;
      })
      .catch(() => atlasLookup);
    return atlasLookupPromise;
  };

  let activeEl = null;
  let pinnedEl = null;
  const hideTip = () => {
    pinnedEl = null;
    if (activeEl) {
      if (activeEl.getAttribute('aria-describedby') === 'beta-glossary-tip') {
        activeEl.removeAttribute('aria-describedby');
      }
      activeEl = null;
    }
    tip.hidden = true;
  };
  const showTip = (el) => {
    const key = el?.dataset?.glossary;
    if (!key) return;
    const norm = key.toLowerCase();
    const entry = BASIC_GLOSSARY[norm] || atlasLookup.get(norm);
    if (!entry) {
      if (!atlasLookupLoaded) {
        ensureAtlasLookup().then(() => {
          if (atlasLookup.has(norm)) showTip(el);
        });
      }
      return;
    }
    if (activeEl && activeEl !== el && activeEl.getAttribute('aria-describedby') === 'beta-glossary-tip') {
      activeEl.removeAttribute('aria-describedby');
    }
    activeEl = el;
    el.setAttribute('aria-describedby', 'beta-glossary-tip');
    tip.textContent = '';
    const strong = document.createElement('strong');
    strong.textContent = entry.title;
    const body = document.createElement('span');
    body.textContent = entry.def;
    tip.append(strong, body);
    tip.hidden = false;
    const rect = el.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const left = Math.max(10, Math.min(vw - tipRect.width - 10, rect.left + (rect.width - tipRect.width) / 2));
    const below = rect.bottom + 8 + tipRect.height <= vh - 10;
    const top = below ? rect.bottom + 8 : Math.max(10, rect.top - tipRect.height - 8);
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  };

  document.addEventListener('mouseover', (e) => {
    const target = e.target.closest?.('[data-glossary]');
    if (target) showTip(target);
  });
  document.addEventListener('mouseout', (e) => {
    const target = e.target.closest?.('[data-glossary]');
    if (target && target === activeEl && target !== pinnedEl && (!e.relatedTarget || !target.contains(e.relatedTarget))) {
      hideTip();
    }
  });
  document.addEventListener('focusin', (e) => {
    const target = e.target.closest?.('[data-glossary]');
    if (target) showTip(target);
  });
  document.addEventListener('focusout', (e) => {
    const target = e.target.closest?.('[data-glossary]');
    if (target && target === activeEl && target !== pinnedEl) hideTip();
  });
  document.addEventListener('click', (e) => {
    const target = e.target.closest?.('[data-glossary]');
    if (target) {
      if (pinnedEl === target && !tip.hidden) hideTip();
      else {
        pinnedEl = target;
        showTip(target);
      }
    } else if (activeEl) {
      hideTip();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !tip.hidden) hideTip();
  });
}
