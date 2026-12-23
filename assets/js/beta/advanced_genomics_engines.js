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
  oc: { id: 'oc', label: 'Oᶜ (Operador Constitutivo)', desc: 'Operador mutado em cis; LacI não consegue ligar (transcrição constitutiva).' },
  mero_oc_cis: { id: 'mero_oc_cis', label: "Merodiploide F': I⁺OᶜZ⁻ / I⁻O⁺Z⁺", desc: 'Oᶜ atua apenas em cis: mantém lacZ⁻Y⁺A⁺ transcrito constitutivamente (mesmo sem lactose), enquanto o alelo funcional Z⁺ sob O⁺ segue reprimido por LacI⁺ em trans até a indução!' },
  mero_is_trans: { id: 'mero_is_trans', label: "Merodiploide F': IˢO⁺Z⁺ / I⁺O⁺Z⁺", desc: 'lacIˢ difunde no citoplasma (efeito trans-dominante), bloqueando ambos os operadores O⁺ mesmo com alolactose.' }
};

export function simulateLacOperon({ glucose = false, lactose = true, genotype = 'wt' } = {}) {
  const geno = LAC_GENOTYPES[genotype] ? genotype : 'wt';
  const capActive = !glucose; // Baixa glicose -> ↑ cAMP -> complexo cAMP-CAP ativo; Glicose alta -> EIIA^Glc desfosforilada inibe permease LacY (exclusão de indutor)
  let repressorBound = false;
  if (geno === 'wt' || geno === 'mero_oc_cis') repressorBound = !lactose;
  else if (geno === 'lacIs' || geno === 'mero_is_trans') repressorBound = true;
  else if (geno === 'lacI-' || geno === 'oc') repressorBound = false;

  let levelPct = 0;
  let stateLabel = 'Reprimido (OFF)';
  let tone = 'muted';

  const isConstitutive = geno === 'oc' || geno === 'lacI-';
  if (repressorBound) {
    levelPct = capActive ? 2 : 0;
    stateLabel = (geno === 'lacIs' || geno === 'mero_is_trans')
      ? 'Bloqueio Irreversível (lacIˢ trans-dominante)'
      : (geno === 'mero_oc_cis'
        ? 'Z⁺ Reprimido em trans (Oᶜ transcreve apenas lacZ⁻Y⁺A⁺ em cis)'
        : 'Reprimido (LacI no Operador)');
    tone = 'danger';
  } else if (capActive) {
    levelPct = 100;
    stateLabel = geno === 'mero_oc_cis'
      ? 'Cis-Restrito: Z⁺ funcional induzido (Oᶜ só afeta lacZ⁻Y⁺A⁺ em cis)'
      : 'Transcrição Máxima (ON · cAMP-CAP ativo)';
    tone = 'success';
  } else if (isConstitutive) {
    levelPct = 15;
    stateLabel = 'Transcrição Basal Constitutiva (~15% · ↓cAMP-CAP, independe de LacY)';
    tone = 'warn';
  } else {
    // Exclusão de indutor (EIIA^Glc bloqueia LacY) reduz transcrição real para ~3–5% (~12% apenas com IPTG ou LacY pré-induzida)
    levelPct = 4;
    stateLabel = 'Transcrição Basal Muito Baixa (~4% · Exclusão de Indutor + ↓cAMP-CAP)';
    tone = 'warn';
  }

  const mrnaPolycistronic = geno === 'mero_oc_cis' && repressorBound
    ? 'lacZ⁻Y⁺A⁺ constitutivo em cis (Oᶜ); lacZ⁺ reprimido em trans'
    : (levelPct >= 50
      ? 'lacZ · lacY · lacA abundantes'
      : (isConstitutive
        ? 'lacZ · lacY · lacA basais (~15% sem cAMP-CAP)'
        : (levelPct >= 3 ? 'lacZ · lacY · lacA traços (~4% · ~12% só c/ IPTG)' : 'Transcrito ausente')));

  return {
    genotype: geno,
    glucose: Boolean(glucose),
    lactose: Boolean(lactose),
    repressorBound,
    capActive,
    inducerExclusion: Boolean(glucose && lactose && !isConstitutive),
    levelPct,
    stateLabel,
    tone,
    mrnaPolycistronic,
    summary: `Operon lac [${LAC_GENOTYPES[geno].label}]: Glicose=${glucose ? 'Alta (↓cAMP + EIIA^Glc inibe LacY)' : 'Baixa (↑cAMP-CAP)'} · Lactose=${lactose ? 'Presente (Alolactose)' : 'Ausente'} → ${stateLabel} (${levelPct}%).`
  };
}

export function simulateTrpOperon({ tryptophan = 'low' } = {}) {
  const mode = ['high', 'medium', 'low', 'no_translation'].includes(tryptophan) ? tryptophan : 'low';
  if (mode === 'no_translation') {
    return {
      tryptophan: mode,
      trpRBound: false,
      ribosomeStalled: false,
      hairpin: '1–2 (Pausa) + 3–4 (Terminador por ausência de ribossomo)',
      antiterminator: false,
      levelPct: 1,
      stateLabel: 'Atenuação Constitutiva (Sem Tradução de trpL · ~1%)',
      summary: 'Sem ribossomo traduzindo trpL (14 aa), formam-se os grampos 1–2 e 3–4 terminador — demonstrando o acoplamento transcrição-tradução bacteriano.'
    };
  }
  if (mode === 'high') {
    return {
      tryptophan: mode,
      trpRBound: true,
      ribosomeStalled: false,
      hairpin: '3–4 (Terminador Rho-independente + UUUUU-3\')',
      antiterminator: false,
      levelPct: 2,
      stateLabel: 'Reprimido (TrpR ~70×) & Atenuado (~10× · OFF ~2%)',
      summary: 'Trp alto (↑ Trp-tRNA^Trp): TrpR-Trp bloqueia trpO (~70×) e ribossomo atravessa UGG-UGG parando apenas no STOP do líder trpL (14 aa), cobrindo o seg. 2 e formando o grampo terminador 3–4.'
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
      summary: 'Trp moderado: operador parcialmente livre, porém disponibilidade suficiente de Trp-tRNA^Trp permite tradução rápida de trpL e terminação em 3–4 na maioria das transcrições.'
    };
  }
  return {
    tryptophan: mode,
    trpRBound: false,
    ribosomeStalled: true,
    hairpin: '2–3 (Antiterminador · após pausa 1–2)',
    antiterminator: true,
    levelPct: 98,
    stateLabel: 'Antiterminação Ativa (ON · ~98%)',
    summary: 'Trp escasso (↓ Trp-tRNA^Trp): TrpR inativo e ribossomo estaciona nos códons UGG-UGG (seg. 1 de trpL após pausa em 1–2); seg. 2 pareia com seg. 3 formando o grampo antiterminador 2–3 (trpEDCBA transcrito).'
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
    fidelity: 'Alta (1 nt ou patch longo 2–10 nt)',
    phase: 'Todas as fases (G1/S/G2)',
    disease: 'Polipose associada a MUTYH (MAP) · Polipose por NTHL1 · Síndrome Hiper-IgM tipo 5 (UNG) · AOA1 (APTX)'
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
    disease: 'Imunodeficiência Combinada Grave (SCID radiossensível) · Síndrome LIG4 (LIG4)'
  }
};

export function evaluateSyntheticLethality({ brcaDeficient, brcaStatus, parpInhibitor = false } = {}) {
  const status = ['wt', 'het', 'hom'].includes(brcaStatus)
    ? brcaStatus
    : (brcaDeficient ? 'hom' : 'wt');
  const brcaLost = status === 'hom';
  const parpi = Boolean(parpInhibitor);
  if (brcaLost && parpi) {
    return {
      brcaStatus: 'hom',
      brcaDeficient: true,
      parpInhibitor: true,
      viabilityPct: 6,
      syntheticLethality: true,
      tone: 'danger',
      status: 'Letalidade Sintética (Tumor BRCA⁻/⁻ pós-LOH · Morte Celular)',
      mechanism: 'PARPi aprisiona PARP1 em SSBs e gera gaps pós-replicativos de ssDNA; sem BRCA1/2 (LOH no tumor), HR falha e MMEJ/POLQ + NHEJ caótico levam à catástrofe mitótica.'
    };
  }
  if (status === 'het' && parpi) {
    return {
      brcaStatus: 'het',
      brcaDeficient: false,
      parpInhibitor: true,
      viabilityPct: 84,
      syntheticLethality: false,
      tone: 'success',
      status: 'Janela Terapêutica (Célula Somática Portadora BRCA⁺/⁻ Preservada)',
      mechanism: 'Embora portador germinativo heterozigoto, o alelo selvagem residual garante HR funcional (BRCA⁺/⁻), preservando tecidos normais enquanto ataca seletivamente o tumor BRCA⁻/⁻.'
    };
  }
  if (status === 'wt' && parpi) {
    return {
      brcaStatus: 'wt',
      brcaDeficient: false,
      parpInhibitor: true,
      viabilityPct: 86,
      syntheticLethality: false,
      tone: 'accent',
      status: 'Sobrevivência Preservada (Célula Normal BRCA⁺/⁺ com HR Ativa)',
      mechanism: 'PARPi gera DSBs associados à forquilha S, mas BRCA1/BRCA2/RAD51 íntegros resgatam o DNA por Recombinação Homóloga sem erro.'
    };
  }
  if (brcaLost && !parpi) {
    return {
      brcaStatus: 'hom',
      brcaDeficient: true,
      parpInhibitor: false,
      viabilityPct: 82,
      syntheticLethality: false,
      tone: 'warn',
      status: 'Sobrevivência Tumoral (BRCA⁻/⁻ compensado por BER/PARP1)',
      mechanism: 'Mesmo com HR deficiente pós-LOH (BRCA⁻/⁻), o reparo rápido de SSBs por PARP1 evita o colapso de forquilhas e mantém o tumor viável.'
    };
  }
  return {
    brcaStatus: status,
    brcaDeficient: false,
    parpInhibitor: false,
    viabilityPct: 100,
    syntheticLethality: false,
    tone: 'success',
    status: status === 'het' ? 'Homeostase Somática (Portador BRCA⁺/⁻ sem PARPi)' : 'Homeostase Genômica (BER/PARP1 + HR/BRCA⁺/⁺ Íntegros)',
    mechanism: 'HR e BER/PARP1 cooperam mantendo estabilidade cromossômica.'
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
    marks: `${meth >= 60 ? 'Ilha CpG promotora 5mC ↑ + H3K27me3 (facult.) / H3K9me3 (constit.)' : 'Ilha CpG promotora hipometilada'} · ${acet >= 60 ? 'H3K9ac/H3K27ac ↑ (HAT)' : 'Histonas hipoacetiladas (HDAC)'}`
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
  as_ube3a_mut: {
    id: 'as_ube3a_mut',
    name: 'Angelman (Mutação Patogênica em UBE3A Materno · ~10–15%)',
    paternalAllele: 'UBE3A silenciado fisiologicamente em neurônios pelo transcrito antissenso UBE3A-ATS',
    maternalAllele: '1 cópia materna presente, porém com variante patogênica LOF em UBE3A',
    phenotype: 'Síndrome de Angelman com MS-MLPA 100% NORMAL (armadilha diagnóstica clássica: exige sequenciamento de UBE3A!).',
    methylationTest: 'MS-MLPA: metilação 50%/50% e dosagem 2× normais; diagnóstico por sequenciamento NGS/Sanger de UBE3A.'
  },
  x_inactivation: {
    id: 'x_inactivation',
    name: 'Lionização (Inativação do X · lncRNA XIST / Corpúsculo de Barr)',
    paternalAllele: 'Em 46,XX: escolha aleatória (~50:50) no embrião entre Xᵖᵃᵗ ou Xᵐᵃᵗ',
    maternalAllele: 'XIST recobre o X inativo recrutando PRC2 (H3K27me3) e metilação de ilhas CpG',
    phenotype: 'Compensação de dose gênica e mosaicismo funcional (ex.: pelagem cálico / portadoras DMD/G6PD).',
    methylationTest: 'Corpúsculo de Barr = N_X − 1; 15–20% dos genes do X escapam (regiões PAR1/PAR2 + genes dispersos em Xp como KDM6A).'
  }
};

/* ═══════════════════════════════════════════════════════════════
 * 4. NONSENSE-MEDIATED DECAY (NMD · REGRA 50–55 NT + START-PROXIMAL + 3'-UTR)
 * ═══════════════════════════════════════════════════════════════ */
export function evaluateNmdRule({ exonLengths = [120, 140, 130, 180], ptcPosNt = 280, has3UtrIntron = false } = {}) {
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
  const lastEjcNt = lastExonStart - 1; // Última junção éxon-éxon; complexos EJC ligam ~20-24 nt à montante da junção
  const ptc = Math.max(1, Math.min(totalNt, Math.round(Number(ptcPosNt) || 1)));
  const ptcExonObj = exonBounds.find(b => ptc >= b.start && ptc <= b.end) || exonBounds[0];
  const distUpstreamOfLastEjc = lastEjcNt - ptc;

  let outcome = 'nmd';
  let label = 'NMD Ativado (Degradação do RNAm)';
  let tone = 'accent';
  let proteinEffect = 'Perda de Função (Haploinsuficiência): transcrito degradado via UPF1/SMG6 antes de acumular peptídeo truncado.';

  let longExonEscape = false;
  if (ptc <= 100) {
    outcome = 'escape';
    label = `Escape Start-Proximal (nt ${ptc} ≤ 100 nt do AUG)`;
    tone = 'warn';
    proteinEffect = 'Escape Proximal ao Início (Lindeboom 2016): interação PABPC1/eIF4G ou reiniciação traducional em AUG alternativo reduz drasticamente eficiência do NMD.';
  } else if (has3UtrIntron && (ptc > lastEjcNt || distUpstreamOfLastEjc <= 55)) {
    outcome = 'nmd';
    label = 'NMD Ativado por Íntron na 3\'-UTR (>55 nt antes da EJC 3\'-UTR)';
    tone = 'accent';
    proteinEffect = 'Exceção clássica: presença de íntron/EJC na 3\'-UTR após o PTC (seja no final do penúltimo éxon ou no último éxon) recruta UPF1 e desencadeia NMD.';
  } else if (ptcExonObj.len > 400 && ptc <= lastEjcNt && distUpstreamOfLastEjc > 55) {
    outcome = 'escape';
    longExonEscape = true;
    label = `Escape por Éxon Longo (${ptcExonObj.len} nt > 400 nt · Lindeboom 2016)`;
    tone = 'warn';
    proteinEffect = 'Escape de NMD em Éxon Longo (>400 nt): grande distância entre o PTC e a junção EJC a jusante reduz o recrutamento de UPF1, permitindo proteína truncada estável.';
  } else if (ptc > lastEjcNt) {
    outcome = 'escape';
    label = 'Escape ao NMD (PTC no Último Éxon)';
    tone = 'danger';
    proteinEffect = 'Proteína Truncada Estável: nenhuma junção/EJC permanece a jusante do PTC (interação eRF3–PABP1 impede decaimento); risco de efeito dominante-negativo.';
  } else if (distUpstreamOfLastEjc < 50) {
    outcome = 'escape';
    label = `Escape ao NMD (${distUpstreamOfLastEjc} nt < 50 nt da última junção)`;
    tone = 'danger';
    proteinEffect = 'Proteína Truncada Estável: o ribossomo remove a última EJC (−24 nt antes da junção) por proximidade antes de montar o complexo UPF1.';
  } else if (distUpstreamOfLastEjc <= 55) {
    outcome = 'borderline';
    label = `Zona Limiar NMD (${distUpstreamOfLastEjc} nt · Janela 50–55 nt à montante da última junção)`;
    tone = 'warn';
    proteinEffect = 'Eficiência Intermediária de NMD: fração variável escapa gerando mistura de haploinsuficiência e peptídeo truncado.';
  } else {
    outcome = 'nmd';
    label = `NMD Ativado (${distUpstreamOfLastEjc} nt > 55 nt à montante da última junção)`;
    tone = 'accent';
  }

  return {
    totalNt,
    exonBounds,
    lastEjcNt,
    has3UtrIntron: Boolean(has3UtrIntron),
    ptcPosNt: ptc,
    ptcExon: ptcExonObj.exon,
    distUpstreamOfLastEjc,
    thresholdStartNt: Math.max(1, lastEjcNt - 55),
    thresholdEndNt: Math.max(1, lastEjcNt - 50),
    outcome,
    longExonEscape,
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
    usesAs: true,
    drug: 'Codeína (Analgesia) / Tamoxifeno',
    role: 'Bioativação hepática (Codeína → Morfina; Tamoxifeno → Endoxifeno)',
    diplotypes: {
      '*1/*1': { label: '*1/*1 (Normal × Normal)', score: 2.0, phenotype: 'Metabolizador Normal (NM)', zone: 'Terapêutica', pct: 55, tone: 'success', rec: 'Usar dose padrão conforme bula.' },
      '*1/*10': { label: '*1/*10 (Normal × Reduzido *10 · AS 1.25)', score: 1.25, phenotype: 'Metabolizador Normal (NM · limiar)', zone: 'Terapêutica (CPIC 2020)', pct: 48, tone: 'success', rec: 'Desde CPIC 2020 (*10 = 0.25), AS 1.25 mantém classificação NM.' },
      '*1/*4': { label: '*1/*4 (Normal × Nulo · AS 1.0)', score: 1.0, phenotype: 'Metabolizador Intermediário (IM)', zone: 'Resposta Reduzida', pct: 32, tone: 'warn', rec: 'Monitorar eficácia; considerar alternativa não-CYP2D6 para tamoxifeno.' },
      '*4/*4': { label: '*4/*4 (Nulo × Nulo · AS 0.0)', score: 0.0, phenotype: 'Metabolizador Lento (PM)', zone: 'Falha Terapêutica', pct: 8, tone: 'danger', rec: 'Evitar Codeína (sem conversão para morfina) e Tamoxifeno (usar inibidor de aromatase).' },
      '*4/*4xN': { label: '*4/*4×N (Duplicação de Alelo Nulo!)', score: 0.0, phenotype: 'Metabolizador Lento (PM · Armadilha)', zone: 'Falha Terapêutica', pct: 8, tone: 'danger', rec: 'Atenção: duplicação de alelo nulo (*4×N) tem AS = 0.0 (PM), NÃO é ultrarrápido! Evitar Codeína.' },
      '*1/*1xN': { label: '*1/*1×N (Duplicação Funcional · AS ≥ 3.0)', score: 3.0, phenotype: 'Metabolizador Ultrarrápido (UM)', zone: 'Toxicidade Grave', pct: 95, tone: 'danger', rec: 'CONTRAINDICADO Codeína/Tramadol: conversão massiva em morfina causa depressão respiratória potencialmente fatal.' }
    }
  },
  SLCO1B1: {
    id: 'SLCO1B1',
    gene: 'SLCO1B1 (rs4149056 c.521T>C)',
    usesAs: false,
    drug: 'Sinvastatina / Atorvastatina',
    role: 'Transportador OATP1B1 de captação hepática de estatinas (CPIC 2022)',
    diplotypes: {
      '*1/*1': { label: '*1/*1 (TT — Função Normal)', score: 2.0, phenotype: 'Função Normal', zone: 'Terapêutica', pct: 50, tone: 'success', rec: 'Prescrever dose inicial desejada com monitoramento clínico padrão.' },
      '*1/*5': { label: '*1/*5 (TC — Função Diminuída)', score: 1.0, phenotype: 'Função Diminuída (OATP1B1)', zone: 'Risco Moderado Miopatia', pct: 74, tone: 'warn', rec: 'CPIC 2022: preferir estatina alternativa (Fluvastatina/Pravastatina) ou limitar Sinvastatina ≤ 20 mg/dia se indispensável.' },
      '*5/*5': { label: '*5/*5 (CC — Função Baixa)', score: 0.0, phenotype: 'Função Deficiente (OATP1B1)', zone: 'Alto Risco Rabdomiólise', pct: 94, tone: 'danger', rec: 'EVITAR Sinvastatina (↑AUC ~220%): prescrever Fluvastatina/Pravastatina em dose ajustada.' }
    }
  },
  CYP2C9_VKORC1: {
    id: 'CYP2C9_VKORC1',
    gene: 'CYP2C9 + VKORC1 (−1639G>A)',
    usesAs: true,
    drug: 'Varfarina (Anticoagulante Oral)',
    role: 'Metabolismo S-varfarina (CYP2C9 AS) + Alvo farmacodinâmico VKORC1 (−1639G>A)',
    diplotypes: {
      '*1/*1 + GG': { label: 'CYP2C9 *1/*1 (AS 2.0) + VKORC1 GG', score: 2.0, phenotype: 'Sensibilidade Normal', zone: 'Dose ~5–7 mg/dia', pct: 52, tone: 'success', rec: 'Dose padrão guiada por RNI (INR alvo 2,0–3,0).' },
      '*1/*3 + GA': { label: 'CYP2C9 *1/*3 (AS 1.0) + VKORC1 GA', score: 1.0, phenotype: 'Sensibilidade Moderada', zone: 'Dose ~3–4 mg/dia', pct: 75, tone: 'warn', rec: 'Reduzir dose inicial em 30–40% para evitar supraterapêutica na 1ª semana.' },
      '*2/*3 + AA': { label: 'CYP2C9 *2/*3 (AS 0.5) + VKORC1 AA', score: 0.5, phenotype: 'Alta Sensibilidade (Hemorragia)', zone: 'Dose ~0,5–2 mg/dia', pct: 93, tone: 'danger', rec: 'Iniciar com dose mínima (0,5–2 mg/dia) ou preferir DOAC não dependente de VKORC1.' }
    }
  },
  DPYD: {
    id: 'DPYD',
    gene: 'DPYD (CPIC Fluoropirimidinas)',
    usesAs: true,
    drug: '5-Fluorouracil (5-FU) / Capecitabina',
    role: 'Enzima limitante do catabolismo de fluoropirimidinas (>80% da eliminação)',
    diplotypes: {
      '*1/*1': { label: '*1/*1 (Normal · AS 2.0)', score: 2.0, phenotype: 'Metabolizador Normal (NM)', zone: 'Terapêutica', pct: 50, tone: 'success', rec: 'Dose oncológica padrão.' },
      '*1/HapB3': { label: '*1/HapB3 (Função Reduzida · AS 1.5)', score: 1.5, phenotype: 'Metabolizador Intermediário (IM)', zone: 'Toxicidade Moderada', pct: 68, tone: 'warn', rec: 'CPIC 2018+: reduzir dose inicial de 5-FU/Capecitabina em 50% já a partir de AS 1.5.' },
      '*1/*2A': { label: '*1/*2A (Deficiência Parcial · AS 1.0)', score: 1.0, phenotype: 'Metabolizador Intermediário (IM)', zone: 'Toxicidade Hematológica/GI', pct: 78, tone: 'warn', rec: 'Reduzir dose inicial de 5-FU / Capecitabina em 50% e titular conforme tolerância.' },
      '*2A/*2A': { label: '*2A/*2A (Nulo · AS 0.0)', score: 0.0, phenotype: 'Metabolizador Lento (PM)', zone: 'Toxicidade Sistêmica Fatal', pct: 98, tone: 'danger', rec: 'CONTRAINDICADO: risco grave de neutropenia febril e mucosite fatal; escolher esquema alternativo.' }
    }
  },
  CYP2C19: {
    id: 'CYP2C19',
    gene: 'CYP2C19 (c.681G>A *2 / −806C>T *17)',
    usesAs: false,
    drug: 'Clopidogrel (Antiplaquetário)',
    role: 'Bioativação hepática do pró-fármaco Clopidogrel em metabólito tiol ativo (inibição P2Y12)',
    diplotypes: {
      '*1/*1': { label: '*1/*1 (Normal × Normal)', score: 2.0, phenotype: 'Metabolizador Normal (NM)', zone: 'Terapêutica', pct: 54, tone: 'success', rec: 'Usar Clopidogrel em dose padrão (75 mg/dia).' },
      '*1/*2': { label: '*1/*2 (Normal × Splicing Nulo *2)', score: 1.0, phenotype: 'Metabolizador Intermediário (IM)', zone: 'Resposta Reduzida', pct: 30, tone: 'warn', rec: 'CPIC 2022: em síndrome coronariana aguda/stent, evitar Clopidogrel; preferir Prasugrel ou Ticagrelor.' },
      '*2/*2': { label: '*2/*2 (Nulo × Nulo · c.681G>A)', score: 0.0, phenotype: 'Metabolizador Lento (PM)', zone: 'Falha Terapêutica (Trombose)', pct: 9, tone: 'danger', rec: 'EVITAR Clopidogrel: alto risco de trombose de stent; prescrever Prasugrel ou Ticagrelor.' },
      '*1/*17': { label: '*1/*17 (Normal × Aumento *17)', score: 2.5, phenotype: 'Metabolizador Rápido (RM)', zone: 'Terapêutica', pct: 68, tone: 'success', rec: 'Usar Clopidogrel em dose padrão; monitorar risco leve de sangramento.' },
      '*17/*17': { label: '*17/*17 (Aumento × Aumento)', score: 3.0, phenotype: 'Metabolizador Ultrarrápido (UM)', zone: 'Terapêutica (↑ Sangramento)', pct: 78, tone: 'warn', rec: 'Dose padrão de Clopidogrel (CPIC); atenção clínica a sangramento em pacientes de alto risco.' }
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
    usesAs: gene.usesAs,
    drug: gene.drug,
    role: gene.role,
    diplotype: dKey,
    availableDiplotypes: keys,
    asBadge: gene.usesAs ? `AS ${info.score.toFixed(info.score % 0.5 === 0 && info.score % 1 !== 0 ? 1 : (info.score === 1.25 ? 2 : 1))}` : 'Sem AS (CPIC)',
    ...info
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 6. INTERPRETADOR MINI-NGS / VCF (DP · VAF · GQ · SOR/FS/SB · MULTIALÉLICOS)
 * ═══════════════════════════════════════════════════════════════ */
export const VCF_PRESET_TEXT = [
  '##fileformat=VCFv4.2',
  '#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\tSAMPLE',
  'chr11\t5227002\trs334\tT\tA\t99\tPASS\tGENE=HBB;SOR=0.8\tGT:DP:AD:GQ\t0/1:120:58,62:99',
  'chr17\t7674220\tTP53_R248Q\tC\tT\t84\tPASS\tGENE=TP53;SOR=1.1\tGT:DP:AD:GQ\t0/1:200:168,32:88',
  'chr7\t117559590\trs113993960\tATCT\tA\t99\tPASS\tGENE=CFTR;SOR=0.9\tGT:DP:AD:GQ\t1/1:95:3,92:99',
  'chr12\t25245350\tKRAS_art\tC\tT\t14\tLowQual\tGENE=KRAS;SOR=4.6\tGT:DP:AD:GQ\t0/1:12:11,1:11'
].join('\n');

const MAX_VCF_LINES = 500;

export function parseAndEvaluateVcf(vcfText = '', { minDp = 20, minGq = 20, minVaf = 0.05 } = {}) {
  const allDataLines = String(vcfText || '').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  const truncated = allDataLines.length > MAX_VCF_LINES;
  const lines = allDataLines.slice(0, MAX_VCF_LINES);
  const variants = [];
  let skippedLines = 0;

  lines.forEach((line) => {
    const tabCols = line.split(/\t+/);
    const cols = tabCols.length >= 8 ? tabCols : line.split(/\s+/);
    if (cols.length < 8) { skippedLines++; return; }
    const [chrom, posRaw, id, ref, altRaw, qualRaw, filter = 'PASS', info = '', fmt = 'GT:DP:AD:GQ', sample = ''] = cols;
    const fmtParts = fmt.split(':');
    const smpParts = sample.split(':');
    const rec = {};
    fmtParts.forEach((k, i) => { rec[k] = smpParts[i]; });

    const alts = String(altRaw || '.').split(',').filter(Boolean);
    const adParts = (rec.AD && rec.AD.includes(',')) ? rec.AD.split(',').map(x => Math.max(0, parseInt(x, 10) || 0)) : null;
    const adSum = adParts ? adParts.reduce((a, b) => a + b, 0) : 0;
    const parsedDp = parseInt(rec.DP, 10);
    const infoDpMatch = info.match(/(?:^|;)DP=(\d+)(?:;|$)/i);
    const infoDp = infoDpMatch ? parseInt(infoDpMatch[1], 10) : NaN;
    const dp = Number.isFinite(parsedDp) ? Math.max(0, parsedDp) : (adSum > 0 ? adSum : (Number.isFinite(infoDp) ? Math.max(0, infoDp) : 0));
    const parsedGq = parseInt(rec.GQ, 10);
    const parsedQual = parseInt(qualRaw, 10);
    const gq = Number.isFinite(parsedGq) ? parsedGq : (Number.isFinite(parsedQual) ? parsedQual : null);

    // Suporte a SOR (GATK StrandOddsRatio), FS (FisherStrand), SB escalar legado e SB 4-tupla rf,rr,af,ar
    let sb = 1.0;
    let sbMetric = 'SOR';
    const sorM = info.match(/(?:^|;)SOR=(\d+(?:\.\d+)?)(?:;|$)/i);
    const sb4M = info.match(/(?:^|;)SB=(\d+),(\d+),(\d+),(\d+)(?:;|$)/i);
    const sb1M = info.match(/(?:^|;)SB=(\d+(?:\.\d+)?)(?:;|$)/i);
    const fsM = info.match(/(?:^|;)FS=(\d+(?:\.\d+)?)(?:;|$)/i);
    if (sorM) {
      sb = Number(sorM[1]);
    } else if (sb4M) {
      const [, rf, rr, af, ar] = sb4M.map(Number);
      const fwd = (af + 1) / (rf + 1);
      const rev = (ar + 1) / (rr + 1);
      sb = Number(Math.max(fwd / rev, rev / fwd).toFixed(2));
      sbMetric = 'SB₄';
    } else if (sb1M) {
      sb = Number(sb1M[1]);
      sbMetric = 'SB';
    }
    const fsVal = fsM ? Number(fsM[1]) : 0;
    const geneMatch = info.match(/(?:^|;)GENE=([^;]+)/i);
    const gene = geneMatch ? geneMatch[1] : '—';
    const passFilter = filter.toUpperCase() === 'PASS' || filter === '.';

    alts.forEach((alt, aIdx) => {
      let adRef = adParts ? adParts[0] : (parseInt(rec.RO, 10) || dp);
      let adAlt = 0;
      let vaf = null;

      if (adParts && adParts.length > aIdx + 1) {
        adAlt = adParts[aIdx + 1];
        const denom = Math.max(1, adSum || dp);
        vaf = Number((adAlt / denom).toFixed(3));
      } else if (rec.AO !== undefined) {
        const aoList = String(rec.AO).split(',').map(x => Math.max(0, parseInt(x, 10) || 0));
        adAlt = aoList[aIdx] || 0;
        vaf = Number((adAlt / Math.max(1, adRef + aoList.reduce((a, b) => a + b, 0))).toFixed(3));
      } else if (rec.AF !== undefined) {
        const afList = String(rec.AF).split(',').map(Number);
        if (Number.isFinite(afList[aIdx])) {
          vaf = Number(Math.max(0, Math.min(1, afList[aIdx])).toFixed(3));
          adAlt = Math.round(dp * vaf);
          adRef = Math.max(0, dp - adAlt);
        }
      } else {
        const infoAfMatch = info.match(/(?:^|;)AF=([^;]+)/i);
        if (infoAfMatch) {
          const afList = String(infoAfMatch[1]).split(',').map(Number);
          if (Number.isFinite(afList[aIdx])) {
            vaf = Number(Math.max(0, Math.min(1, afList[aIdx])).toFixed(3));
            adAlt = Math.round(dp * vaf);
            adRef = Math.max(0, dp - adAlt);
          }
        }
      }

      const vafPct = vaf !== null ? Number((vaf * 100).toFixed(1)) : null;
      const vafOk = vaf !== null ? vaf >= minVaf : true;
      const gqOk = gq !== null ? gq >= minGq : minGq <= 0;
      const sbOk = sb <= 3.5 && fsVal <= 60;
      const passQc = passFilter && dp >= minDp && gqOk && vafOk && sbOk;

      const gt = String(rec.GT || '');
      let callClass = 'Sugestiva de Somática ou Mosaicismo';
      let tone = 'accent';
      if (!passQc) {
        callClass = 'Artefato / Baixa Qualidade';
        tone = 'muted';
      } else if ((gt === '0/0' || gt === '0|0') && (vaf === 0 || adAlt === 0)) {
        callClass = 'Homozigoto Referência (0/0)';
        tone = 'muted';
      } else if (vaf === null) {
        callClass = (gt === '1/1' || gt === '1|1') ? 'Genótipo 1/1 (VAF N/D)' : 'Genótipo Heterozigoto (VAF N/D)';
        tone = 'warn';
      } else if (vaf >= 0.85) {
        callClass = (gt === '0/1' || gt === '0|1' || gt === '1|0')
          ? 'Discordância GT×VAF (VAF ≥85% c/ GT 0/1)'
          : 'Compatível c/ Germinativa Hom';
        tone = 'danger';
      } else if (vaf >= 0.35) {
        callClass = (gt === '1/1' || gt === '1|1')
          ? 'Discordância GT×VAF (VAF Het c/ GT 1/1)'
          : 'Compatível c/ Germinativa Het';
        tone = 'warn';
      } else if (gt === '1/1' || gt === '1|1') {
        callClass = 'Sugestiva de Somática ou Mosaicismo (discordante de GT 1/1)';
        tone = 'accent';
      }

      variants.push({
        index: variants.length + 1,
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
        sbMetric,
        fs: fsVal,
        filter,
        passQc,
        callClass,
        tone,
        clinicalCaveat: 'Nota: em tumores com alta pureza ou LOH, variantes somáticas podem atingir VAF 40–85%; pareamento germinativo normal é padrão-ouro.'
      });
    });
  });

  return {
    total: variants.length,
    qcPassed: variants.filter(v => v.passQc).length,
    skippedLines,
    truncated,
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
    inheritance: 'Ligada ao X (penetrância incompleta em mulheres · lionização)',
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
    aaNote: 'Íntron 1 (Perda de frataxina · herança AR bialélica)',
    inheritance: 'Autossômica Recessiva (AR)',
    biasSex: 'neutral',
    thresholds: { normalMax: 33, intermediateMax: 65, reducedMax: 65, fullMin: 66 },
    scaleMax: 150
  }
};

export function classifyRepeatExpansion(locusKey = 'HTT', repeats = 42) {
  const locus = REPEAT_DISORDERS[locusKey] || REPEAT_DISORDERS.HTT;
  const r = Math.max(5, Math.min(1200, Math.round(Number(repeats) || 20)));
  const t = locus.thresholds;

  let zone = 'normal';
  let label = 'Alelo Normal';
  let tone = 'success';
  let clinicalNote = 'Trinca estável na meiose; sem manifestação clínica.';

  if (r >= t.fullMin) {
    zone = 'full';
    if (locus.id === 'FMR1') {
      label = 'Mutação Completa (Metilação FMR1)';
      clinicalNote = 'Hipermetilação da ilha CpG silencia FMRP (X Frágil).';
    } else if (locus.id === 'FXN') {
      label = 'Alelo Expandido AR (≥66× GAA)';
      clinicalNote = 'Herança Autossômica Recessiva: 1 alelo gera portador assintomático; doença clínica exige expansão bialélica (tipicamente 600–1200 GAA em ambos alelos).';
    } else {
      label = 'Faixa Patogênica Completa';
      clinicalNote = `Acima do limiar (${t.fullMin}×): penetrância completa e instabilidade somática/meiótica.`;
    }
    tone = 'danger';
  } else if (locus.id === 'FMR1' && r > t.intermediateMax) {
    zone = 'premutation';
    label = 'Pré-Mutação (55–200× CGG)';
    tone = 'warn';
    clinicalNote = 'Risco de FXTAS/FXPOI; expande para >200× APENAS na transmissão materna (homens transmissores passam apenas pré-mutação).';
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
  const stepJump = (base, sexForStep = parentSex) => {
    // FMR1: Paradoxo de Sherman — transmissão paterna nunca expande para mutação completa (>200); materna expande!
    if (locus.id === 'FMR1' && sexForStep === 'paternal') {
      return base >= 55 ? Math.min(180, base) : base;
    }
    if (locus.id === 'FMR1' && sexForStep === 'maternal' && base >= 55) return Math.min(480, base + 135);
    if (locus.id === 'HTT' && sexForStep === 'paternal' && base >= 34) return base + 9;
    if (locus.id === 'DMPK' && sexForStep === 'maternal' && base >= 40) return base + 35;
    // FXN (Autossômica Recessiva): não há antecipação dominante vertical clássica
    if (locus.id === 'FXN') return base >= locus.thresholds.normalMax ? (sexForStep === 'paternal' ? Math.max(20, base - 2) : base + 2) : base;
    return base >= locus.thresholds.normalMax ? base + 3 : base;
  };
  const r1 = stepJump(r0, parentSex);
  // No Paradoxo de Sherman (FMR1 paterno), G1 (pai) -> G2 (filha, estável <=200) -> G3 (neto, transmissão materna obrigatória >200!)
  const g3Sex = (locus.id === 'FMR1' && parentSex === 'paternal') ? 'maternal' : parentSex;
  const r2 = stepJump(r1, g3Sex);
  return {
    locusKey: locus.id,
    parentSex,
    isAutosomalRecessive: locus.id === 'FXN',
    shermanPaternalNote: locus.id === 'FMR1' && parentSex === 'paternal'
      ? 'Paradoxo de Sherman: pais transmissores (NTM) passam apenas pré-mutação (≤200× CGG) às filhas; a expansão para >200× ocorre somente na meiose/embriogênese materna.'
      : null,
    generations: [
      { gen: 'G1 (Avô/Avó)', ...classifyRepeatExpansion(locus.id, r0) },
      { gen: 'G2 (Pai/Mãe)', ...classifyRepeatExpansion(locus.id, r1) },
      { gen: 'G3 (Filho/Filha)', ...classifyRepeatExpansion(locus.id, r2) }
    ]
  };
}
