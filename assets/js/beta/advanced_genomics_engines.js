/**
 * assets/js/beta/advanced_genomics_engines.js
 * Motores puros de Biologia Molecular Avançada & Genômica Clínica (Rodada J1):
 * 1. Regulação Procariota: Operon lac (cAMP-CAP + LacI/Oc) e Operon trp (TrpR + Atenuação 1-2/2-3/3-4)
 * 2. Vias de Reparo de DNA (BER, NER, MMR, HR, NHEJ) & Letalidade Sintética (BRCA × PARPi)
 * 3. Epigenética & Imprinting Genômico (Metilação CpG, Acetilação H3K9ac/H3K27ac, 15q11-q13 PWS/AS, XIST)
 * 4. Splicing / Nonsense-Mediated Decay (NMD — Regra clássica dos 50–55 nt à montante da última EJC)
 * 5. Farmacogenética Clínica CPIC (CYP2D6, SLCO1B1, CYP2C9/VKORC1, DPYD)
 * 6. Interpretador Mini-NGS / VCF (VAF, DP, GQ, Strand Bias e Classificação Somática vs Germinativa)
 * 7. Mutações Dinâmicas (HTT CAG, FMR1 CGG, DMPK CTG, FXN GAA) & Antecipação Genética
 */

/* ═══════════════════════════════════════════════════════════════
 * 1. REGULAÇÃO GÊNICA: OPERON LAC & OPERON TRP
 * ═══════════════════════════════════════════════════════════════ */
export const LAC_GENOTYPES = {
  wt: { id: 'wt', label: 'Selvagem (lacI⁺ / O⁺)', desc: 'Repressor LacI funcional; alolactose induz liberação do operador.' },
  'lacI-': { id: 'lacI-', label: 'lacI⁻ (Repressor Ausente)', desc: 'Perda de função de LacI; operador sempre livre (expressão constitutiva modulada por CAP).' },
  lacIs: { id: 'lacIs', label: 'lacIˢ (Super-Repressor)', desc: 'Mutação no sítio da alolactose: LacI permanece ligado ao operador mesmo com lactose.' },
  oc: { id: 'oc', label: 'Oᶜ (Operador Constitutivo)', desc: 'Operador mutado em cis; LacI não consegue ligar (transcrição constitutiva).' }
};

export function simulateLacOperon({ glucose = false, lactose = true, genotype = 'wt' } = {}) {
  const geno = LAC_GENOTYPES[genotype] ? genotype : 'wt';
  const capActive = !glucose; // Baixa glicose -> ↑ cAMP -> complexo cAMP-CAP ativo
  let repressorBound = false;
  if (geno === 'wt') repressorBound = !lactose;
  else if (geno === 'lacIs') repressorBound = true;
  else if (geno === 'lacI-' || geno === 'oc') repressorBound = false;

  let levelPct = 0;
  let stateLabel = 'Reprimido (OFF)';
  let tone = 'muted';

  if (repressorBound) {
    levelPct = capActive ? 2 : 0;
    stateLabel = geno === 'lacIs' ? 'Bloqueio Irreversível (lacIˢ)' : 'Reprimido (LacI no Operador)';
    tone = 'danger';
  } else if (capActive) {
    levelPct = 100;
    stateLabel = 'Transcrição Máxima (ON · cAMP-CAP ativo)';
    tone = 'success';
  } else {
    levelPct = 12;
    stateLabel = 'Transcrição Basal Baixa (Repressão Catabólica por Glicose)';
    tone = 'warn';
  }

  return {
    genotype: geno,
    glucose: Boolean(glucose),
    lactose: Boolean(lactose),
    repressorBound,
    capActive,
    levelPct,
    stateLabel,
    tone,
    mrnaPolycistronic: levelPct >= 50 ? 'lacZ · lacY · lacA abundantes' : (levelPct > 5 ? 'lacZ · lacY · lacA traços' : 'Transcrito ausente'),
    summary: `Operon lac [${LAC_GENOTYPES[geno].label}]: Glicose=${glucose ? 'Alta (↓cAMP)' : 'Baixa (↑cAMP-CAP)'} · Lactose=${lactose ? 'Presente' : 'Ausente'} → ${stateLabel} (${levelPct}%).`
  };
}

export function simulateTrpOperon({ tryptophan = 'low' } = {}) {
  const mode = ['high', 'medium', 'low'].includes(tryptophan) ? tryptophan : 'low';
  if (mode === 'high') {
    return {
      tryptophan: mode,
      trpRBound: true,
      ribosomeStalled: false,
      hairpin: '3–4 (Terminador Rho-independente + Cauda U)',
      antiterminator: false,
      levelPct: 2,
      stateLabel: 'Reprimido & Atenuado (OFF · ~2%)',
      summary: 'Trp alto: TrpR-Trp bloqueia trpO e ribossomo traduz rapidamente os códons UGG-UGG do líder trpL, formando o grampo terminador 3–4.'
    };
  }
  if (mode === 'medium') {
    return {
      tryptophan: mode,
      trpRBound: false,
      ribosomeStalled: false,
      hairpin: '3–4 (Atenuação parcial predominante)',
      antiterminator: false,
      levelPct: 28,
      stateLabel: 'Atenuação Parcial (~28%)',
      summary: 'Trp moderado: operador parcialmente livre, porém tradução ainda rápida em trpL favorece terminação precoce no grampo 3–4 na maior parte das rodadas.'
    };
  }
  return {
    tryptophan: mode,
    trpRBound: false,
    ribosomeStalled: true,
    hairpin: '2–3 (Antiterminador)',
    antiterminator: true,
    levelPct: 98,
    stateLabel: 'Antiterminação Ativa (ON · ~98%)',
    summary: 'Trp escasso: TrpR inativo e ribossomo estaciona nos códons UGG-UGG do segmento 1 de trpL; o segmento 2 pareia com o 3 formando o grampo antiterminador 2–3 (trpEDCBA transcrito).'
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 2. REPARO DE DNA & LETALIDADE SINTÉTICA (BRCA × PARPi)
 * ═══════════════════════════════════════════════════════════════ */
export const DNA_REPAIR_PATHWAYS = {
  BER: {
    id: 'BER',
    name: 'Reparo por Excisão de Base (BER)',
    lesion: 'Bases oxidadas (8-oxoG), desaminação (C→U), quebras de fita simples (SSB)',
    enzymes: ['DNA Glicosilase (OGG1)', 'APE1', 'PARP1', 'Pol β', 'XRCC1–LIG3'],
    fidelity: 'Alta (1 nt ou patch curto)',
    phase: 'Todas as fases (G1/S/G2)',
    disease: 'Polipose associada a MUTYH (MAP) · Deficiência de LIG4'
  },
  NER: {
    id: 'NER',
    name: 'Reparo por Excisão de Nucleotídeo (NER)',
    lesion: 'Lesões volumosas: dímeros de pirimidina por UV (CPD / 6-4PP) e adutos de cisplatina',
    enzymes: ['XPC–RAD23B', 'TFIIH (XPB/XPD)', 'XPA', 'XPF–ERCC1 & XPG', 'Pol δ/ε + LIG1'],
    fidelity: 'Alta (excisão de ~24–32 nt)',
    phase: 'G1 / S / G2 (GG-NER e TC-NER)',
    disease: 'Xeroderma Pigmentoso (XP) · Síndrome de Cockayne'
  },
  MMR: {
    id: 'MMR',
    name: 'Reparo de Pareamento Incorreto (MMR)',
    lesion: 'Erros de replicação e alças de inserção/deleção em microssatélites (MSI-H)',
    enzymes: ['MutSα (MSH2–MSH6)', 'MutLα (MLH1–PMS2)', 'EXO1', 'PCNA', 'Pol δ + LIG1'],
    fidelity: 'Muito Alta (reduz erro em ~1000×)',
    phase: 'Pós-replicativo (Fase S / G2)',
    disease: 'Síndrome de Lynch (HNPCC — câncer colorretal e endometrial)'
  },
  HR: {
    id: 'HR',
    name: 'Recombinação Homóloga (HR)',
    lesion: 'Quebras de fita dupla (DSB) e colapso de forquilhas de replicação',
    enzymes: ['MRN (MRE11–RAD50–NBS1)', 'ATM', 'BRCA1', 'PALB2–BRCA2', 'RAD51 (invasão de fita)'],
    fidelity: 'Livre de erro (usa cromátide irmã como molde)',
    phase: 'S e G2 (requer cromátide irmã)',
    disease: 'Síndrome Mama/Ovário Hereditária (BRCA1/BRCA2) · Anemia de Fanconi'
  },
  NHEJ: {
    id: 'NHEJ',
    name: 'Junção de Extremidades Não Homólogas (NHEJ)',
    lesion: 'Quebras de fita dupla (DSB) por radiação ionizante ou V(D)J',
    enzymes: ['Ku70/Ku80', 'DNA-PKcs', 'Artemis', 'Pol μ/λ', 'XRCC4–XLF–LIG4'],
    fidelity: 'Propensa a pequenos Indels (1–5 pb)',
    phase: 'Todas (dominante em G0/G1)',
    disease: 'Imunodeficiência Combinada Grave (SCID radiossensível)'
  }
};

export function evaluateSyntheticLethality({ brcaDeficient = false, parpInhibitor = false } = {}) {
  const brca = Boolean(brcaDeficient);
  const parpi = Boolean(parpInhibitor);
  if (brca && parpi) {
    return {
      brcaDeficient: true,
      parpInhibitor: true,
      viabilityPct: 6,
      syntheticLethality: true,
      tone: 'danger',
      status: 'Letalidade Sintética (Morte Celular Tumoral · DSBs Irreparáveis)',
      mechanism: 'PARPi aprisiona PARP1 em quebras SSB → forquilhas de replicação colapsam em DSBs; sem BRCA1/BRCA2 (HR ausente), a célula recorre a NHEJ caótico e sofre catástrofe mitótica.'
    };
  }
  if (!brca && parpi) {
    return {
      brcaDeficient: false,
      parpInhibitor: true,
      viabilityPct: 86,
      syntheticLethality: false,
      tone: 'accent',
      status: 'Sobrevivência Preservada (Célula Normal BRCA⁺ com HR Ativa)',
      mechanism: 'PARPi gera DSBs associados à forquilha S, mas BRCA1/BRCA2/RAD51 íntegros resgatam o DNA por Recombinação Homóloga sem erro.'
    };
  }
  if (brca && !parpi) {
    return {
      brcaDeficient: true,
      parpInhibitor: false,
      viabilityPct: 82,
      syntheticLethality: false,
      tone: 'warn',
      status: 'Sobrevivência Tumoral (Compensação por BER/PARP1)',
      mechanism: 'Mesmo com HR deficiente (BRCA⁻), o reparo rápido de quebras simples por PARP1 evita o colapso de forquilhas e mantém o tumor viável.'
    };
  }
  return {
    brcaDeficient: false,
    parpInhibitor: false,
    viabilityPct: 100,
    syntheticLethality: false,
    tone: 'success',
    status: 'Homeostase Genômica (BER/PARP1 + HR/BRCA Íntegros)',
    mechanism: 'Ambas as vias cooperam mantendo estabilidade cromossômica.'
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 3. EPIGENÉTICA & IMPRINTING GENÔMICO
 * ═══════════════════════════════════════════════════════════════ */
export function simulateChromatinState({ cpgMethylationPct = 10, histoneAcetylationPct = 85 } = {}) {
  const meth = Math.max(0, Math.min(100, Number(cpgMethylationPct) || 0));
  const acet = Math.max(0, Math.min(100, Number(histoneAcetylationPct) || 0));
  // Acetilação abre nucleossomos (+), metilação CpG recruta MeCP2/HDAC condensando (−)
  const rawScore = 50 + (acet - 50) * 0.65 - (meth - 50) * 0.72;
  const opennessPct = Math.round(Math.max(0, Math.min(100, rawScore)));
  const expressionPct = Math.round(Math.max(0, Math.min(100, opennessPct * 1.05 - meth * 0.15)));

  let state = 'Cromatina Intermediária / Bivalente';
  let tone = 'warn';
  let nucleosomeGap = 24;
  if (opennessPct >= 62) {
    state = 'Eucromatina Aberta (Promotor Acessível · Pol II Ativa)';
    tone = 'success';
    nucleosomeGap = 42;
  } else if (opennessPct <= 35) {
    state = 'Heterocromatina Condensada (Silenciamento Epigenético)';
    tone = 'danger';
    nucleosomeGap = 10;
  }

  return {
    cpgMethylationPct: meth,
    histoneAcetylationPct: acet,
    opennessPct,
    expressionPct,
    nucleosomeGap,
    state,
    tone,
    marks: `${meth >= 60 ? '5mCpG ↑ + H3K9me3/H3K27me3' : 'CpG hipometilado'} · ${acet >= 60 ? 'H3K9ac/H3K27ac ↑ (HAT)' : 'Histonas hipoacetiladas (HDAC)'}`
  };
}

export const IMPRINTING_SCENARIOS = {
  normal_15q: {
    id: 'normal_15q',
    name: 'Normal 15q11.2–q13.1 (Imprinting Balanceado)',
    paternalAllele: 'SNRPN/NDN ativo (desmetilado) · UBE3A silenciado em neurônios',
    maternalAllele: 'SNRPN metilado (silenciado) · UBE3A ativo em neurônios',
    phenotype: 'Expressão monoalélica fisiológica de SNRPN (pai) e UBE3A (mãe) → Fenótipo Normal.',
    methylationTest: 'MS-MLPA: 50% alelo paterno não metilado + 50% alelo materno metilado.'
  },
  pws_del_pat: {
    id: 'pws_del_pat',
    name: 'Prader-Willi (Deleção Paterna 15q11-q13 · ~70%)',
    paternalAllele: 'DELETADO (ausência de alelo paterno ativo para SNRPN/SNORD116)',
    maternalAllele: 'SNRPN metilado por imprinting materno (silenciado)',
    phenotype: 'Síndrome de Prader-Willi: hipotonia neonatal, hiperfagia e obesidade infantil.',
    methylationTest: 'MS-MLPA: apenas banda metilada (materna) detectada em 15q11.2.'
  },
  pws_upd_mat: {
    id: 'pws_upd_mat',
    name: 'Prader-Willi (Dissomia Uniparental Materna · UPDmat ~25%)',
    paternalAllele: 'Ausente (duas cópias 15q maternas herdadas sem alelo paterno)',
    maternalAllele: '2× cópias maternas (ambas SNRPN metiladas/silenciadas · UBE3A 2×)',
    phenotype: 'Síndrome de Prader-Willi sem deleção visível em aCGH (requer MS-MLPA ou SNP-array).',
    methylationTest: 'Dosagem 2 cópias normal, porém 100% metilação materna em SNRPN.'
  },
  as_del_mat: {
    id: 'as_del_mat',
    name: 'Angelman (Deleção Materna 15q11-q13 · ~70%)',
    paternalAllele: 'UBE3A silenciado fisiologicamente pelo RNA antissenso UBE3A-ATS paterno',
    maternalAllele: 'DELETADO (perda da cópia neuronal funcional de UBE3A)',
    phenotype: 'Síndrome de Angelman: ataxia, crises epilépticas, ausência de fala e riso frequente.',
    methylationTest: 'MS-MLPA: apenas banda não metilada (paterna) detectada em 15q11.2.'
  },
  as_upd_pat: {
    id: 'as_upd_pat',
    name: 'Angelman (Dissomia Uniparental Paterna · UPDpat ~5%)',
    paternalAllele: '2× cópias paternas (ambas com UBE3A silenciado em neurônios)',
    maternalAllele: 'Ausente (zero cópia ativa de UBE3A no córtex/hipocampo)',
    phenotype: 'Síndrome de Angelman com cariótipo/aCGH quantitativo normal.',
    methylationTest: 'Dosagem 2 cópias, 0% metilação materna em SNRPN.'
  },
  x_inactivation: {
    id: 'x_inactivation',
    name: 'Lionização (Inativação do X · lncRNA XIST / Corpúsculo de Barr)',
    paternalAllele: 'Em 46,XX: escolha aleatória (~50:50) no embrião entre Xᵖᵃᵗ ou Xᵐᵃᵗ',
    maternalAllele: 'XIST recobre o X inativo recrutando PRC2 (H3K27me3) e metilação CpG',
    phenotype: 'Compensação de dose gênica e mosaicismo funcional (ex.: pelagem cálico / portadoras DMD/G6PD).',
    methylationTest: 'Cromatina sexual (Corpúsculo de Barr = N_X − 1); 15–20% dos genes escapam na região PAR.'
  }
};

/* ═══════════════════════════════════════════════════════════════
 * 4. NONSENSE-MEDIATED DECAY (NMD · REGRA 50–55 NT DA ÚLTIMA EJC)
 * ═══════════════════════════════════════════════════════════════ */
export function evaluateNmdRule({ exonLengths = [120, 140, 130, 180], ptcPosNt = 280 } = {}) {
  const exons = (Array.isArray(exonLengths) ? exonLengths : [120, 140, 130, 180])
    .map(v => Math.max(30, Math.round(Number(v) || 100)))
    .slice(0, 6);
  if (exons.length < 2) exons.push(150);

  let cum = 0;
  const exonBounds = exons.map((len, idx) => {
    const start = cum + 1;
    cum += len;
    return { exon: idx + 1, len, start, end: cum };
  });
  const totalNt = cum;
  const lastExonStart = exonBounds[exonBounds.length - 1].start;
  const lastEjcNt = lastExonStart - 1; // Última junção éxon-éxon fica ao final do penúltimo éxon
  const ptc = Math.max(1, Math.min(totalNt, Math.round(Number(ptcPosNt) || 1)));
  const ptcExonObj = exonBounds.find(b => ptc >= b.start && ptc <= b.end) || exonBounds[0];
  const distUpstreamOfLastEjc = lastEjcNt - ptc;

  let outcome = 'nmd';
  let label = 'NMD Ativado (Degradação do RNAm)';
  let tone = 'accent';
  let proteinEffect = 'Perda de Função (Haploinsuficiência): transcrito degradado via UPF1/SMG6 antes de acumular peptídeo truncado.';

  if (ptc > lastEjcNt) {
    outcome = 'escape';
    label = 'Escape ao NMD (PTC no Último Éxon)';
    tone = 'danger';
    proteinEffect = 'Proteína Truncada Estável: nenhuma EJC permanece a jusante do PTC; risco de ganho de função tóxico ou efeito dominante-negativo.';
  } else if (distUpstreamOfLastEjc < 50) {
    outcome = 'escape';
    label = `Escape ao NMD (${distUpstreamOfLastEjc} nt < 50 nt da última EJC)`;
    tone = 'danger';
    proteinEffect = 'Proteína Truncada Estável: o ribossomo remove a última EJC por proximidade (<50 nt) antes da montagem do complexo de decaimento.';
  } else if (distUpstreamOfLastEjc <= 55) {
    outcome = 'borderline';
    label = `Zona Limiar NMD (${distUpstreamOfLastEjc} nt · Janela 50–55 nt)`;
    tone = 'warn';
    proteinEffect = 'Eficiência Intermediária de NMD: fração variável escapa gerando mistura de haploinsuficiência e peptídeo truncado.';
  } else {
    outcome = 'nmd';
    label = `NMD Ativado (${distUpstreamOfLastEjc} nt > 55 nt à montante da última EJC)`;
    tone = 'accent';
  }

  return {
    totalNt,
    exonBounds,
    lastEjcNt,
    ptcPosNt: ptc,
    ptcExon: ptcExonObj.exon,
    distUpstreamOfLastEjc,
    thresholdStartNt: Math.max(1, lastEjcNt - 55),
    thresholdEndNt: Math.max(1, lastEjcNt - 50),
    outcome,
    label,
    tone,
    proteinEffect
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 5. FARMACOGENÉTICA CLÍNICA (CPIC GUIDELINES)
 * ═══════════════════════════════════════════════════════════════ */
export const PGX_GENES = {
  CYP2D6: {
    id: 'CYP2D6',
    gene: 'CYP2D6',
    drug: 'Codeína (Analgesia) / Tamoxifeno',
    role: 'Bioativação hepática (Codeína → Morfina; Tamoxifeno → Endoxifeno)',
    diplotypes: {
      '*1/*1': { label: '*1/*1 (Normal × Normal)', score: 2.0, phenotype: 'Metabolizador Normal (NM)', zone: 'Terapêutica', pct: 55, tone: 'success', rec: 'Usar dose padrão conforme bula.' },
      '*1/*4': { label: '*1/*4 (Normal × Nulo)', score: 1.0, phenotype: 'Metabolizador Intermediário (IM)', zone: 'Resposta Reduzida', pct: 32, tone: 'warn', rec: 'Monitorar eficácia; considerar alternativa não-CYP2D6 para tamoxifeno.' },
      '*4/*4': { label: '*4/*4 (Nulo × Nulo)', score: 0.0, phenotype: 'Metabolizador Lento (PM)', zone: 'Falha Terapêutica', pct: 8, tone: 'danger', rec: 'Evitar Codeína (sem conversão para morfina) e Tamoxifeno (usar inibidor de aromatase / analgésico alternativo).' },
      '*1/*1xN': { label: '*1/*1×N (Duplicação Funcional)', score: 3.0, phenotype: 'Metabolizador Ultrarrápido (UM)', zone: 'Toxicidade Grave', pct: 95, tone: 'danger', rec: 'CONTRAINDICADO Codeína/Tramadol: conversão massiva em morfina causa depressão respiratória potencialmente fatal.' }
    }
  },
  SLCO1B1: {
    id: 'SLCO1B1',
    gene: 'SLCO1B1 (rs4149056 c.521T>C)',
    drug: 'Sinvastatina / Atorvastatina',
    role: 'Transportador OATP1B1 de captação hepática de estatinas',
    diplotypes: {
      '*1/*1': { label: '*1/*1 (TT — Função Normal)', score: 2.0, phenotype: 'Função Normal', zone: 'Terapêutica', pct: 50, tone: 'success', rec: 'Prescrever dose inicial desejada com monitoramento clínico padrão.' },
      '*1/*5': { label: '*1/*5 (TC — Função Diminuída)', score: 1.0, phenotype: 'Função Diminuída', zone: 'Risco Moderado Miopatia', pct: 74, tone: 'warn', rec: 'Limitar Sinvastatina ≤ 20 mg/dia ou trocar para Pravastatina / Rosuvastatina.' },
      '*5/*5': { label: '*5/*5 (CC — Função Baixa)', score: 0.0, phenotype: 'Função Deficiente', zone: 'Alto Risco Rabdomiólise', pct: 94, tone: 'danger', rec: 'EVITAR Sinvastatina (↑AUC ~220%): prescrever estatina alternativa (Fluvastatina/Pravastatina) em dose ajustada.' }
    }
  },
  CYP2C9_VKORC1: {
    id: 'CYP2C9_VKORC1',
    gene: 'CYP2C9 + VKORC1 (−1639G>A)',
    drug: 'Varfarina (Anticoagulante Oral)',
    role: 'Metabolismo S-varfarina (CYP2C9) + Alvo vitamina K epóxido redutase (VKORC1)',
    diplotypes: {
      '*1/*1 + GG': { label: 'CYP2C9 *1/*1 + VKORC1 GG', score: 2.0, phenotype: 'Sensibilidade Normal', zone: 'Dose ~5–7 mg/dia', pct: 52, tone: 'success', rec: 'Dose padrão guiada por RNI (INR alvo 2,0–3,0).' },
      '*1/*3 + GA': { label: 'CYP2C9 *1/*3 + VKORC1 GA', score: 1.0, phenotype: 'Sensibilidade Moderada', zone: 'Dose ~3–4 mg/dia', pct: 75, tone: 'warn', rec: 'Reduzir dose inicial em 30–40% para evitar supraterapêutica na 1ª semana.' },
      '*2/*3 + AA': { label: 'CYP2C9 *2/*3 + VKORC1 AA', score: 0.3, phenotype: 'Alta Sensibilidade (Hemorragia)', zone: 'Dose ~0,5–2 mg/dia', pct: 93, tone: 'danger', rec: 'Iniciar com dose mínima (0,5–2 mg/dia) ou preferir DOAC não dependente de VKORC1.' }
    }
  },
  DPYD: {
    id: 'DPYD',
    gene: 'DPYD (rs3918290 c.1905+1G>A)',
    drug: '5-Fluorouracil (5-FU) / Capecitabina',
    role: 'Enzima limitante do catabolismo de fluoropirimidinas (>80% da eliminação)',
    diplotypes: {
      '*1/*1': { label: '*1/*1 (Normal · AS 2.0)', score: 2.0, phenotype: 'Metabolizador Normal (NM)', zone: 'Terapêutica', pct: 50, tone: 'success', rec: 'Dose oncológica padrão.' },
      '*1/*2A': { label: '*1/*2A (Deficiência Parcial · AS 1.0)', score: 1.0, phenotype: 'Metabolizador Intermediário (IM)', zone: 'Toxicidade Hematológica/GI', pct: 78, tone: 'warn', rec: 'Reduzir dose inicial de 5-FU / Capecitabina em 50% e titular conforme tolerância.' },
      '*2A/*2A': { label: '*2A/*2A (Nulo · AS 0.0)', score: 0.0, phenotype: 'Metabolizador Lento (PM)', zone: 'Toxicidade Sistêmica Fatal', pct: 98, tone: 'danger', rec: 'CONTRAINDICADO: risco grave de neutropenia febril e mucosite fatal; escolher esquema alternativo.' }
    }
  }
};

export function evaluatePharmacogenetics(geneKey = 'CYP2D6', diplotype = '*1/*1') {
  const gene = PGX_GENES[geneKey] || PGX_GENES.CYP2D6;
  const keys = Object.keys(gene.diplotypes);
  const dKey = gene.diplotypes[diplotype] ? diplotype : keys[0];
  const info = gene.diplotypes[dKey];
  return {
    geneKey: gene.id,
    geneLabel: gene.gene,
    drug: gene.drug,
    role: gene.role,
    diplotype: dKey,
    availableDiplotypes: keys,
    ...info
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 6. INTERPRETADOR MINI-NGS / VCF (DP · VAF · GQ · STRAND BIAS)
 * ═══════════════════════════════════════════════════════════════ */
export const VCF_PRESET_TEXT = [
  '##fileformat=VCFv4.2',
  '#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\tSAMPLE',
  'chr11\t5227002\trs334\tT\tA\t99\tPASS\tGENE=HBB;SB=0.8\tGT:DP:AD:GQ\t0/1:120:58,62:99',
  'chr17\t7674220\tTP53_R248Q\tC\tT\t84\tPASS\tGENE=TP53;SB=1.1\tGT:DP:AD:GQ\t0/1:200:168,32:88',
  'chr7\t117559590\trs113993960\tATCT\tA\t99\tPASS\tGENE=CFTR;SB=0.9\tGT:DP:AD:GQ\t1/1:95:3,92:99',
  'chr12\t25245350\tKRAS_art\tC\tT\t14\tLowQual\tGENE=KRAS;SB=4.6\tGT:DP:AD:GQ\t0/1:12:11,1:11'
].join('\n');

export function parseAndEvaluateVcf(vcfText = '', { minDp = 20, minGq = 20, minVaf = 0.05 } = {}) {
  const lines = String(vcfText || '').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  const variants = [];

  lines.forEach((line, idx) => {
    const cols = line.split(/\t+|\s{2,}/).length >= 8 ? line.split(/\t+/) : line.split(/\s+/);
    if (cols.length < 8) return;
    const [chrom, posRaw, id, ref, alt, qualRaw, filter = 'PASS', info = '', fmt = 'GT:DP:AD:GQ', sample = ''] = cols;
    const fmtParts = fmt.split(':');
    const smpParts = sample.split(':');
    const rec = {};
    fmtParts.forEach((k, i) => { rec[k] = smpParts[i]; });

    let adRef = 0;
    let adAlt = 0;
    if (rec.AD && rec.AD.includes(',')) {
      const [rStr, aStr] = rec.AD.split(',');
      adRef = Math.max(0, parseInt(rStr, 10) || 0);
      adAlt = Math.max(0, parseInt(aStr, 10) || 0);
    }
    const dp = Math.max(1, parseInt(rec.DP, 10) || (adRef + adAlt) || 1);
    if (!adRef && !adAlt) adRef = dp;
    const gq = rec.GQ !== undefined ? (parseInt(rec.GQ, 10) || 0) : (parseInt(qualRaw, 10) || 50);
    const sbMatch = info.match(/(?:^|;)SB=([0-9.]+)/i);
    const sb = sbMatch ? Number(sbMatch[1]) : 1.0;
    const geneMatch = info.match(/(?:^|;)GENE=([^;]+)/i);
    const gene = geneMatch ? geneMatch[1] : '—';
    const vaf = Number((adAlt / Math.max(1, adRef + adAlt)).toFixed(3));
    const vafPct = Number((vaf * 100).toFixed(1));

    const passFilter = filter.toUpperCase() === 'PASS' || filter === '.';
    const passQc = passFilter && dp >= minDp && gq >= minGq && vaf >= minVaf && sb <= 3.5;

    let callClass = 'Somática / Mosaicismo';
    let tone = 'accent';
    if (!passQc) {
      callClass = 'Artefato / Baixa Qualidade';
      tone = 'muted';
    } else if (vaf >= 0.85) {
      callClass = 'Germinativa Homozigota';
      tone = 'danger';
    } else if (vaf >= 0.35) {
      callClass = 'Germinativa Heterozigota';
      tone = 'warn';
    }

    variants.push({
      index: idx + 1,
      chrom,
      pos: Number(posRaw) || 0,
      id: id && id !== '.' ? id : `${chrom}:${posRaw}`,
      gene,
      ref,
      alt,
      gt: rec.GT || './.',
      dp,
      adRef,
      adAlt,
      vaf,
      vafPct,
      gq,
      sb,
      filter,
      passQc,
      callClass,
      tone
    });
  });

  return {
    total: variants.length,
    qcPassed: variants.filter(v => v.passQc).length,
    variants
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 7. MUTAÇÕES DINÂMICAS (EXPANSÃO DE TRINCAS & ANTECIPAÇÃO)
 * ═══════════════════════════════════════════════════════════════ */
export const REPEAT_DISORDERS = {
  HTT: {
    id: 'HTT',
    gene: 'HTT (4p16.3)',
    disease: 'Doença de Huntington',
    motif: 'CAG',
    aaNote: 'Poliglutamina (Éxon 1)',
    inheritance: 'Autossômica Dominante (AD)',
    biasSex: 'paternal',
    thresholds: { normalMax: 26, intermediateMax: 35, reducedMax: 39, fullMin: 40 },
    scaleMax: 80
  },
  FMR1: {
    id: 'FMR1',
    gene: 'FMR1 (Xq27.3)',
    disease: 'Síndrome do X Frágil',
    motif: 'CGG',
    aaNote: "5'-UTR (Metilação CpG quando >200)",
    inheritance: 'Ligada ao X Dominante (XD)',
    biasSex: 'maternal',
    thresholds: { normalMax: 44, intermediateMax: 54, reducedMax: 200, fullMin: 201 },
    scaleMax: 250
  },
  DMPK: {
    id: 'DMPK',
    gene: 'DMPK (19q13.3)',
    disease: 'Distrofia Miotônica Tipo 1',
    motif: 'CTG',
    aaNote: "3'-UTR (Sequestro MBNL1)",
    inheritance: 'Autossômica Dominante (AD)',
    biasSex: 'maternal',
    thresholds: { normalMax: 34, intermediateMax: 49, reducedMax: 49, fullMin: 50 },
    scaleMax: 180
  },
  FXN: {
    id: 'FXN',
    gene: 'FXN (9q21.11)',
    disease: 'Ataxia de Friedreich',
    motif: 'GAA',
    aaNote: 'Íntron 1 (Perda de frataxina)',
    inheritance: 'Autossômica Recessiva (AR)',
    biasSex: 'neutral',
    thresholds: { normalMax: 33, intermediateMax: 65, reducedMax: 65, fullMin: 66 },
    scaleMax: 150
  }
};

export function classifyRepeatExpansion(locusKey = 'HTT', repeats = 42) {
  const locus = REPEAT_DISORDERS[locusKey] || REPEAT_DISORDERS.HTT;
  const r = Math.max(5, Math.min(500, Math.round(Number(repeats) || 20)));
  const t = locus.thresholds;

  let zone = 'normal';
  let label = 'Alelo Normal';
  let tone = 'success';
  let clinicalNote = 'Trinca estável na meiose; sem manifestação clínica.';

  if (r >= t.fullMin) {
    zone = 'full';
    label = locus.id === 'FMR1' ? 'Mutação Completa (Metilação FMR1)' : 'Faixa Patogênica Completa';
    tone = 'danger';
    clinicalNote = locus.id === 'FMR1'
      ? 'Hipermetilação da ilha CpG silencia FMRP (X Frágil).'
      : `Acima do limiar (${t.fullMin}×): penetrância completa e instabilidade somática/meiótica.`;
  } else if (locus.id === 'FMR1' && r > t.intermediateMax) {
    zone = 'premutation';
    label = 'Pré-Mutação (55–200× CGG)';
    tone = 'warn';
    clinicalNote = 'Risco de FXTAS/FXPOI e altíssima expansão para >200× na transmissão materna.';
  } else if (r > t.intermediateMax && r <= t.reducedMax) {
    zone = 'reduced';
    label = 'Penetrância Reduzida';
    tone = 'warn';
    clinicalNote = 'Pode ou não desenvolver sintomas tardios; alta probabilidade de expandir na prole.';
  } else if (r > t.normalMax) {
    zone = 'intermediate';
    label = 'Alelo Intermediário (Zona Cinza)';
    tone = 'accent';
    clinicalNote = 'Indivíduo assintomático, porém com risco de expansão na linhagem germinativa.';
  }

  return {
    locusKey: locus.id,
    locus,
    repeats: r,
    zone,
    label,
    tone,
    clinicalNote
  };
}

export function simulateAnticipationPedigree(locusKey = 'HTT', startRepeats = 38, parentSex = 'paternal') {
  const locus = REPEAT_DISORDERS[locusKey] || REPEAT_DISORDERS.HTT;
  const r0 = Math.max(10, Math.round(Number(startRepeats) || 38));
  const stepJump = (base) => {
    if (locus.id === 'FMR1' && parentSex === 'maternal' && base >= 55) return base + 125;
    if (locus.id === 'HTT' && parentSex === 'paternal' && base >= 34) return base + 9;
    if (locus.id === 'DMPK' && parentSex === 'maternal' && base >= 40) return base + 35;
    return base >= locus.thresholds.normalMax ? base + 3 : base;
  };
  const r1 = stepJump(r0);
  const r2 = stepJump(r1);
  return {
    locusKey: locus.id,
    parentSex,
    generations: [
      { gen: 'G1 (Avô/Avó)', ...classifyRepeatExpansion(locus.id, r0) },
      { gen: 'G2 (Pai/Mãe)', ...classifyRepeatExpansion(locus.id, r1) },
      { gen: 'G3 (Filho/Filha)', ...classifyRepeatExpansion(locus.id, r2) }
    ]
  };
}
