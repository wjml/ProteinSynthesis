const PAGES = [
  { id: 'splash',            title: 'Protein Synthesis',                category: 'home' },
  { id: 'dna',               title: 'DNA',                              category: 'molecular' },
  { id: 'rna',               title: 'RNA',                              category: 'molecular' },
  { id: 'aminoacids',        title: 'Proteínas e Tradução',             category: 'molecular' },
  { id: 'diseases',          title: 'Doenças Genéticas',                category: 'molecular' },
  { id: 'mendel-theory',     title: 'Genética Mendeliana (Teoria)',     category: 'classical', theory: true },
  { id: 'mendel-lab',        title: 'Genética Mendeliana (Simulador)',  category: 'classical', lab: true },
  { id: 'pedigree-theory',   title: 'Heredogramas (Teoria)',            category: 'classical', theory: true },
  { id: 'pedigree-lab',      title: 'Heredogramas (Simulador)',         category: 'classical', lab: true },
  { id: 'popgen-theory',     title: 'Genética Populacional (Teoria)',   category: 'classical', theory: true },
  { id: 'popgen-lab',        title: 'Genética Populacional (Simulador)',category: 'classical', lab: true },
  { id: 'karyotype-theory',  title: 'Cariótipo (Teoria)',               category: 'classical', theory: true },
  { id: 'karyotype-lab',     title: 'Cariótipo (Simulador)',            category: 'classical', lab: true },
  { id: 'app',               title: 'Simulador Molecular',              category: 'simulator' },
  { id: 'quiz',              title: 'Modo Desafio',                     category: 'interactive' },
  { id: 'app-info',          title: 'Sobre & Tutorial',                 category: 'info' },
  { id: 'feedback',          title: 'Feedback',                         category: 'info' },
];

export default PAGES;
