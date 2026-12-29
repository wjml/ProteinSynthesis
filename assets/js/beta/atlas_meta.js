/**
 * assets/js/beta/atlas_meta.js
 * Metadados leves dos 11 capítulos do Atlas (mantido no core para deep-links e busca).
 */

export const ATLAS_CHAPTER_ORDER = [
  'dogma', 'dna', 'rna', 'codons', 'diseases',
  'crispr', 'mendel', 'popgen', 'cytogen', 'regulation', 'clinical'
];

export const ATLAS_CHAPTER_META = {
  dogma: { num: 1, tag: 'Cap. 1 · Dogma Central', cat: 'molecular', hint: 'Qual a diferença entre Replicação (DNA→DNA), Transcrição (DNA→RNA), Tradução (RNA→Proteína) e Transcrição Reversa (RNA→DNA)?' },
  dna: { num: 2, tag: 'Cap. 2 · DNA', cat: 'molecular', hint: 'O que acontece com o %GC e com as pontes de hidrogênio quando você diminui %A?' },
  rna: { num: 3, tag: 'Cap. 3 · RNA', cat: 'molecular', hint: 'Qual a diferença prática entre excisar íntrons e pular um éxon (splicing alternativo)?' },
  codons: { num: 4, tag: 'Cap. 4 · Códons', cat: 'molecular', hint: 'Quantos códons diferentes levam ao mesmo aminoácido e por que isso protege contra mutações?' },
  diseases: { num: 5, tag: 'Cap. 5 · Patologias', cat: 'molecular', hint: 'Compare como 1 troca de base (HbS), 1 códon de parada (Talassemia) e 1 deleção (ΔF508) afetam a proteína.' },
  crispr: { num: 6, tag: 'Cap. 6 · CRISPR', cat: 'crispr', hint: 'Quando um laboratório prefere reparo por NHEJ em vez de HDR com molde doador?' },
  mendel: { num: 7, tag: 'Cap. 7 · Mendel', cat: 'mendel', hint: 'Qual a diferença entre dominância (mesmo gene) e epistasia (interação entre genes diferentes)?' },
  popgen: { num: 8, tag: 'Cap. 8 · Populações', cat: 'popgen', hint: 'Em que valor de p os heterozigotos (2pq) atingem 50% e por que alelos raros se preservam em Aa?' },
  cytogen: { num: 9, tag: 'Cap. 9 · Citogenética', cat: 'karyotype', hint: 'Por que erro na Meiose I afeta 100% dos gametas, enquanto na Meiose II afeta apenas 50%?' },
  regulation: { num: 10, tag: 'Cap. 10 · Regulação & NMD', cat: 'regulation', hint: 'Diferencie controle negativo/positivo no operon lac, atenuação 2–3 vs 3–4 em trpL, letalidade sintética e a regra 50–55 nt do NMD.' },
  clinical: { num: 11, tag: 'Cap. 11 · Genômica Clínica', cat: 'clinical', hint: 'Compare pró-fármaco (CYP2D6/Codeína) vs eliminação (DPYD/5-FU), interprete VAF/SOR no VCF e diferencie pré-mutação vs mutação completa CGG.' }
};
