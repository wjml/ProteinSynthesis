/**
 * assets/js/beta/three/scene_dna_helix_3d.js
 * Cena Three.js 3D Cinematográfica da Replicação Semiconservativa (v169):
 * - Animação 100% contínua em float (progress = animP) com zero rebuilds por passo!
 * - Replissoma completo esculpido (makeBioDomainMat):
 *   Helicase hexamérica (DnaB/CMG), Topoisomerase/Girase articulada com superenrolamento (+ΔLk) visível,
 *   DNA Polimerase Líder (Pol III/ε mão direita + β-clamp/PCNA), DNA Polimerase Tardia (Pol III/δ + Clamp Loader τ/RFC),
 *   Primase (DnaG/Pol α) depositando Primers RNA dourados, SSB/RPA no laço trombone,
 *   DNA Ligase selando nicks e dNTPs voando continuamente para o sítio ativo.
 * - Fosfatos PO₄⁻ integrados sobre o eixo fosfodiéster no Nível Avançado (zero bolinhas soltas!).
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { getMolGeomPool } from './mol_geom_pool_3d.js';
import { buildOrganicSurfaceGeometry } from './mol_primitives_3d.js';
import {
  clamp,
  smoothstep,
  remap,
  applyActorPresence,
  updateCurveTubeGeometry,
  buildHelicaseRingGroup,
  buildTopoisomeraseGroup,
  buildDnaPolHandGroup
} from './mol_choreo_3d.js';
import {
  BDNA_CONST,
  computeDnaOverviewRadius,
  sampleContinuousStrandPoint
} from './mol_dogma_actors_3d.js';
import { computeReplicationStepLimits } from '../replication_engine.js';

const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

export function getReplication3dTopologyKey(opts = {}) {
  const seq = (String(opts.dna || '').replace(/[^ATCG]/gi, '').toUpperCase() || 'TACAAACTGCTAGACTGTAA').slice(0, 120);
  const wild = String(opts.wildDna || '').replace(/[^ATCG]/gi, '').toUpperCase().slice(0, 120);
  return `${seq.length}|${seq}|${wild}|${opts.org || 'prok'}|${opts.trombone !== false ? 1 : 0}|${opts.eukCtx || 'internal'}|${opts.detailLevel || 'intermediate'}`;
}

export function buildReplication3dScene(THREE, opts = {}, matBank) {
  const {
    dna = 'TACAAACTGCTAGACTGTAA',
    wildDna = '',
    progress = 0,
    org = 'prok',
    eukCtx = 'internal',
    forkDir = 'right',
    trombone = true,
    mismatchCol = -1,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isEuk = org === 'euk';
  const isBasic = detailLevel === 'basic';
  const isAdv = detailLevel === 'advanced';
  const seq = (String(dna || '').replace(/[^ATCG]/gi, '').toUpperCase() || 'TACAAACTGCTAGACTGTAA').slice(0, 120);
  const n = Math.max(6, seq.length);
  const pool = getMolGeomPool(THREE);

  // Tubos dinâmicos (atualizados in-place em updateReplication3dState)
  const topTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.backbone);
  const botTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.chains[1]);
  const leadTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.chains[0]);
  const lagTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.chains[2]);
  const tromboneTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.chains[2]);
  const primerTubes = [
    new THREE.Mesh(new THREE.BufferGeometry(), matBank.disulfide),
    new THREE.Mesh(new THREE.BufferGeometry(), matBank.disulfide),
    new THREE.Mesh(new THREE.BufferGeometry(), matBank.disulfide)
  ];
  const primerTube = primerTubes[0];
  const nickDots = [];
  for (let k = 0; k < 3; k++) {
    const nd = new THREE.Mesh(pool.sphereLow, matBank.atpGlow);
    nd.scale.setScalar(0.115);
    nd.visible = false;
    group.add(nd);
    nickDots.push(nd);
  }
  group.add(topTube, botTube, leadTube, lagTube, tromboneTube, ...primerTubes);

  // InstancedMesh de placas Purina/Pirimidina (pares parentais + pares recém-sintetizados)
  const plateMat = matBank.basePlate || new (THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial)({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.06,
    ...(THREE.MeshPhysicalMaterial ? { clearcoat: 0.58, clearcoatRoughness: 0.20 } : {})
  });
  const maxPlates = n * 4;
  const purInst = new THREE.InstancedMesh(pool.purinePlate, plateMat, maxPlates);
  const pyrInst = new THREE.InstancedMesh(pool.pyrimidinePlate, plateMat, maxPlates);
  const hbInst = new THREE.InstancedMesh(pool.cylUnit, matBank.hbondSolid, n * 6);
  group.add(purInst, pyrInst, hbInst);

  // Nós fosfato PO₄⁻ integrados NO eixo da fita parental (apenas Nível Avançado)
  let poInst = null;
  if (isAdv) {
    poInst = new THREE.InstancedMesh(pool.sphereLow, matBank.phosphate, n * 2);
    poInst.userData = {
      pickable: true,
      pickMeta: {
        kind: 'phosphate',
        label: "Grupo Fosfato (PO₄⁻) · ligação fosfodiéster 3'→5'",
        title: 'Grupo Fosfato (PO₄⁻)',
        subtitle: 'Integrado ao esqueleto açúcar-fosfato',
        body: "Conecta nucleotídeos adjacentes por ligação fosfodiéster 3'→5' conferindo carga negativa ao DNA."
      }
    };
    group.add(poInst);
  }

  // Fita helicoidal orgânica de tensão torsional (+ΔLk) entre Forquilha e Topoisomerase (sem aros de arame!)
  const torsionGroup = new THREE.Group();
  const torsionRings = [];
  const torMat = matBank.makeEnzymeShell(pal.supercoil || '#ea580c', {
    rimHex: pal.warn || '#f59e0b',
    opacity: 0.34
  });
  const torTube = new THREE.Mesh(new THREE.BufferGeometry(), torMat);
  torsionGroup.add(torTube);
  torsionRings.push(torTube);
  torsionGroup.visible = false;
  group.add(torsionGroup);

  // Setas direcionais 5'->3' nas pontas nascentes Líder e Tardia
  const dirArrowGeo = new THREE.CylinderGeometry(0.01, 0.16, 0.36, 8);
  const leadArrow = new THREE.Mesh(dirArrowGeo, matBank.chains[0]);
  leadArrow.rotation.z = -Math.PI / 2;
  leadArrow.visible = false;
  const lagArrow = new THREE.Mesh(dirArrowGeo, matBank.chains[2]);
  lagArrow.rotation.z = Math.PI / 2;
  lagArrow.visible = false;
  group.add(leadArrow, lagArrow);

  // Telomerase (TERT + molde RNA TERC) no modo telômero eucarioto
  let telomeraseGroup = null;
  if (isEuk && eukCtx === 'telomere') {
    telomeraseGroup = new THREE.Group();
    const tertBody = new THREE.Mesh(
      buildOrganicSurfaceGeometry(THREE, [
        { dir: [0.8, 0.5, 0], r: 0.72, sharp: 1.8 },
        { dir: [-0.7, -0.5, 0.2], r: 0.65, sharp: 1.8 }
      ], isBasic ? 1 : 2),
      matBank.makeBioDomainMat(pal.warn, { roughness: 0.36, sheen: 0.45, vertexColors: true })
    );
    tertBody.userData = {
      pickable: true,
      pickMeta: {
        kind: 'telomerase',
        label: 'Telomerase (TERT + RNA TERC · repetições TTAGGG)',
        title: 'Telomerase (TERT + TERC)',
        subtitle: 'Problema da replicação terminal (eucariotos)',
        body: 'Transcriptase reversa especializada que alonga a extremidade 3\' telomérica (TTAGGG) usando seu próprio molde de RNA (TERC).'
      }
    };
    telomeraseGroup.add(tertBody);
    // Molde RNA TERC interno (3'-AAUCCC-5') dentro da cavidade da Telomerase
    const tercPts = [
      new THREE.Vector3(-0.65, -0.18, 0.45),
      new THREE.Vector3(-0.15, 0.05, 0.55),
      new THREE.Vector3(0.45, 0.16, 0.45)
    ];
    telomeraseGroup.add(new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tercPts), 14, 0.075, 7, false),
      matBank.rnaExon2
    ));
    group.add(telomeraseGroup);
  }

  // Atores do Replissoma Esculpido
  const helicaseGroup = buildHelicaseRingGroup(THREE, matBank, { isEuk, detailLevel });
  const topoGroup = buildTopoisomeraseGroup(THREE, matBank, { isEuk, detailLevel });
  const polLeadGroup = buildDnaPolHandGroup(THREE, matBank, { isEuk, isLagging: false, detailLevel });
  const polLagGroup = buildDnaPolHandGroup(THREE, matBank, { isEuk, isLagging: true, detailLevel });

  // Clamp Loader (γ/τ ou RFC) fino e recuado atrás da forquilha (não bloqueia a silhueta frontal)
  const loaderMesh = new THREE.Mesh(
    buildOrganicSurfaceGeometry(THREE, [
      { dir: [0, 1, 0], r: 0.36, sharp: 1.8 },
      { dir: [0, -1, 0], r: 0.36, sharp: 1.8 }
    ], 2),
    matBank.makeBioDomainMat(pal.muted, { roughness: 0.48, sheen: 0.28, vertexColors: true })
  );
  loaderMesh.scale.set(0.38, 0.92, 0.34);
  loaderMesh.userData = {
    pickable: true,
    pickMeta: {
      kind: 'clamp_loader',
      label: isEuk ? 'Complexo RFC (carrega PCNA)' : 'Complexo γ / τ (coordena Pol III Líder + Tardia)',
      title: isEuk ? 'Clamp Loader RFC' : 'Complexo γ / τ',
      subtitle: 'Sincroniza síntese das duas fitas',
      body: 'Conecta fisicamente as polimerases líder e tardia e carrega novos anéis deslizantes em cada fragmento de Okazaki.'
    }
  };

  // Primase (DnaG / Pol α-primase) — entra no início de cada bloco Okazaki depositando primer RNA
  const primaseGroup = new THREE.Mesh(
    buildOrganicSurfaceGeometry(THREE, [
      { dir: [0.8, 0.4, 0.2], r: 0.44, sharp: 1.8 },
      { dir: [-0.7, -0.3, 0.1], r: 0.38, sharp: 1.9 }
    ], isBasic ? 1 : 2),
    matBank.makeBioDomainMat(pal.success, { roughness: 0.36, sheen: 0.48, vertexColors: true })
  );
  primaseGroup.userData = {
    pickable: true,
    pickMeta: {
      kind: 'primase',
      label: isEuk ? 'Pol α-Primase (sintetiza primer RNA 5\'→3\')' : 'Primase DnaG (deposita primer RNA)',
      title: isEuk ? 'Pol α-Primase' : 'Primase DnaG',
      subtitle: 'Fornece extremidade 3\'-OH livre',
      body: 'Sintetiza um curto primer de RNA complementar ao molde para que a DNA Polimerase possa iniciar cada fragmento de Okazaki.'
    }
  };

  // DNA Ligase esculpida como anel C-clamp aberto + 2 domínios orgânicos + ATP brilhante
  const ligaseGroup = new THREE.Group();
  const ligMeta = {
    kind: 'ligase',
    label: 'DNA Ligase (sela ligação fosfodiéster entre Okazakis)',
    title: 'DNA Ligase',
    subtitle: 'Sela quebras (nicks) no esqueleto açúcar-fosfato',
    body: 'Após remoção do primer RNA por Pol I/FEN1, catalisa a ligação covalente final tornando a fita tardia contínua.'
  };
  const ligMat = matBank.makeBioDomainMat(pal.accent, { roughness: 0.32, emissive: pal.accent, emissiveIntensity: 0.16, vertexColors: true });
  const ligArc = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.10, 10, 24, Math.PI * 1.65), matBank.makeBioDomainMat(pal.accent, { roughness: 0.32, vertexColors: false }));
  ligArc.rotation.y = Math.PI / 2;
  ligArc.userData = { pickable: true, pickMeta: ligMeta };
  const ligLobGeo = buildOrganicSurfaceGeometry(THREE, [{ dir: [0.5, 0.7, 0.2], r: 0.32, sharp: 1.8 }], 2);
  const ligDom1 = new THREE.Mesh(ligLobGeo, ligMat);
  ligDom1.position.set(0.14, 0.36, 0.26);
  ligDom1.userData = { pickable: true, pickMeta: ligMeta };
  const ligDom2 = new THREE.Mesh(ligLobGeo, ligMat);
  ligDom2.position.set(-0.14, -0.36, -0.26);
  ligDom2.userData = { pickable: true, pickMeta: ligMeta };
  const ligAtp = new THREE.Mesh(pool.sphereLow, matBank.atpGlow);
  ligAtp.scale.setScalar(0.13);
  ligAtp.position.set(0.22, 0, 0.42);
  ligaseGroup.add(ligArc, ligDom1, ligDom2, ligAtp);
  ligaseGroup.visible = false;

  // Tetrâmeros orgânicos SSB / RPA (4 lóbulos tetraédricos) revestindo o laço trombone
  const ssbMeshes = [];
  if (!isBasic) {
    const ssbGeo = buildOrganicSurfaceGeometry(THREE, [
      { dir: [0.7, 0.7, 0.7], r: 0.24, sharp: 2.0 },
      { dir: [-0.7, -0.7, 0.7], r: 0.24, sharp: 2.0 },
      { dir: [-0.7, 0.7, -0.7], r: 0.24, sharp: 2.0 },
      { dir: [0.7, -0.7, -0.7], r: 0.24, sharp: 2.0 }
    ], 2);
    const ssbMat = matBank.makeBioDomainMat(pal.polar, { roughness: 0.38, sheen: 0.42, vertexColors: true });
    const ssbMeta = {
      kind: 'ssb',
      label: isEuk ? 'Proteína RPA (estabiliza ssDNA)' : 'Tetrâmero SSB (impede reanelamento)',
      title: isEuk ? 'RPA (Replication Protein A)' : 'SSB (Single-Strand Binding)',
      subtitle: 'Proteção de fita simples',
      body: 'Reveste o molde exposto da fita tardia impedindo reanelamento prematuro e grampos secundários.'
    };
    for (let k = 0; k < 4; k++) {
      const ssb = new THREE.Mesh(ssbGeo, ssbMat);
      ssb.userData = { pickable: true, pickMeta: ssbMeta };
      ssb.visible = false;
      group.add(ssb);
      ssbMeshes.push(ssb);
    }
  }

  // dNTPs voando do solvente para os sítios ativos das polimerases
  const dntpDots = [];
  for (let k = 0; k < 6; k++) {
    const d = new THREE.Mesh(pool.sphereLow, matBank.chains[k % matBank.chains.length]);
    d.scale.setScalar(0.13);
    d.visible = false;
    group.add(d);
    dntpDots.push(d);
  }

  // Marcador de mutação/mismatch (se ativo)
  const mutMarker = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), matBank.hbVal6);
  mutMarker.visible = false;
  mutMarker.userData = {
    pickable: true,
    pickMeta: {
      kind: 'mismatch',
      label: 'Mutação / Mismatch · Revisão 3\'→5\' exonuclease',
      title: 'Mismatch na Forquilha',
      subtitle: 'Revisão 3\'→5\' exonuclease',
      body: 'Erro de pareamento detectado; a DNA Polimerase recua e substitui a base incorreta.'
    }
  };
  group.add(mutMarker);

  group.add(helicaseGroup, topoGroup, polLeadGroup, polLagGroup, loaderMesh, primaseGroup, ligaseGroup);

  const originAnchor = new THREE.Object3D();
  const bpAnchor = new THREE.Object3D();
  group.add(originAnchor, bpAnchor);
  const isCb = Boolean(pal.cbSafe);
  const helHex = isCb ? '#d55e00' : '#dc2626';
  const polLeadHex = isCb ? '#0072b2' : '#0284c7';
  const polLagHex = isCb ? '#cc79a7' : '#7c3aed';

  group.userData = {
    _THREE: THREE,
    _matBank: matBank,
    seq,
    wildDna,
    n,
    org,
    eukCtx,
    forkDir,
    isEuk,
    trombone,
    detailLevel,
    progress,
    mismatchCol,
    helicaseGroup,
    topoGroup,
    polLeadGroup,
    polLagGroup,
    actors: {
      topTube, botTube, leadTube, lagTube, tromboneTube, primerTube, primerTubes, nickDots,
      purInst, pyrInst, hbInst, poInst,
      torsionGroup, torsionRings, torTube, leadArrow, lagArrow, telomeraseGroup, originAnchor, bpAnchor,
      helicaseGroup, topoGroup, polLeadGroup, polLagGroup, loaderMesh, primaseGroup, ligaseGroup,
      ssbMeshes, dntpDots, mutMarker
    },
    annotations: [
      { id: 'dna-hel', anchor: helicaseGroup, offset: [0, 0.45, 0], label: isEuk ? 'Helicase CMG' : 'Helicase DnaB', basicLabel: 'Helicase (Abre DNA)', subtitle: 'Rompimento de pontes de H', body: 'Desenrola a dupla-hélice parental consumindo ATP e cria a forquilha de replicação.', colorHex: helHex, priority: 1, visibleWhen: () => helicaseGroup.visible },
      { id: 'dna-pol', anchor: polLeadGroup, offset: [0, -0.45, 0], label: isEuk ? "Pol ε + PCNA (Líder 5'→3')" : "Pol III + β-clamp (Líder 5'→3')", basicLabel: "DNA Pol (Líder 5'→3')", subtitle: 'Síntese contínua', body: "Polimeriza a fita líder de forma contínua no sentido 5'→3' acompanhando a forquilha.", colorHex: polLeadHex, priority: 1, visibleWhen: () => polLeadGroup.visible },
      { id: 'dna-pol-lag', anchor: polLagGroup, offset: [0, 0.45, 0], label: isEuk ? "Pol δ + PCNA (Tardia 5'→3')" : "Pol III (Tardia · Okazaki 5'→3')", subtitle: 'Síntese descontínua (Okazaki)', body: "Sintetiza fragmentos de Okazaki em 5'→3' no sentido oposto ao avanço da forquilha.", colorHex: polLagHex, priority: 2, visibleWhen: () => polLagGroup.visible },
      { id: 'dna-topo', anchor: topoGroup, offset: [0, 0.50, 0], label: isEuk ? 'Topoisomerase (+ΔLk)' : 'DNA Girase (+ΔLk)', subtitle: 'Alívio de superenrolamento', body: 'Cliva e religa o esqueleto fosfodiéster adiante da forquilha aliviando tensão torsional.', colorHex: pal.cbSafe ? '#e69f00' : '#d97706', priority: 2, visibleWhen: () => topoGroup.visible },
      { id: 'dna-prim', anchor: primaseGroup, offset: [0, 0.35, 0], label: isEuk ? 'Pol α-Primase' : 'Primase DnaG', subtitle: 'Primer de RNA', body: "Deposita um curto iniciador de RNA fornecendo extremidade 3'-OH livre para a polimerase.", colorHex: pal.success, priority: 3, visibleWhen: () => primaseGroup.visible && primaseGroup.scale.x > 0.62 },
      { id: 'dna-lig', anchor: ligaseGroup, offset: [0, 0.40, 0], label: 'DNA Ligase', subtitle: 'Selagem de nicks', body: 'Une os fragmentos de Okazaki formando a ligação fosfodiéster final após remoção dos primers.', colorHex: pal.accent, priority: 2, visibleWhen: () => ligaseGroup.visible && ligaseGroup.scale.x > 0.5 },
      ...(telomeraseGroup ? [{ id: 'dna-tert', anchor: telomeraseGroup, offset: [0, 0.45, 0], label: "Telomerase (TERT + TERC · 3' overhang)", basicLabel: 'Telomerase (TERT)', subtitle: 'Replicação terminal', body: 'Alonga extremidades teloméricas usando seu próprio molde interno de RNA.', colorHex: pal.warn, priority: 1 }] : []),
      { id: 'dna-ori', anchor: originAnchor, offset: [0, 0.35, 0], label: isEuk ? "Origem (ORC · 3'→5' / 5'→3')" : "Origem (oriC · 3'→5' / 5'→3')", basicLabel: 'Origem do B-DNA', subtitle: 'Início da replicação', body: 'Ponto onde o complexo de iniciação separa as duas fitas antiparalelas do B-DNA.', colorHex: pal.accent, priority: 1, visibleWhen: () => group.userData.progress < 2.2 },
      { id: 'dna-bp', anchor: bpAnchor, offset: [0, -0.25, 0], label: 'Purina (58%) · Pirimidina (42%)', basicLabel: 'Pares de Bases', subtitle: 'Complementaridade Watson-Crick', body: 'A=T (2 pontes H) e C≡G (3 pontes H) mantêm o diâmetro uniforme de 2,0 nm da hélice.', colorHex: pal.strandLead, priority: 3, visibleWhen: () => group.userData.progress < n * 0.85 }
    ],
    supportsCutaway: !isBasic,
    cutawayOffset: 0.25,
    legend: [
      { label: 'A', colorHex: pal.basic },
      { label: 'T', colorHex: pal.apolar },
      { label: 'C', colorHex: pal.success },
      { label: 'G', colorHex: pal.acid },
      { label: 'Helicase', colorHex: helHex },
      { label: 'Pol Líder', colorHex: polLeadHex },
      { label: 'Pol Tardia', colorHex: polLagHex, minLevel: 'intermediate' },
      { label: 'Primer RNA', colorHex: pal.cbSafe ? '#f0e442' : '#eab308', minLevel: 'intermediate' }
    ],
    focusPresets: [
      { label: 'Visão Geral', target: [0, 0, 0], radius: computeDnaOverviewRadius(n, BDNA_CONST.dx), theta: 0.36, phi: 1.24 },
      { label: 'Forquilha', target: [0, 0, 0], radius: 6.5, theta: 0.16, phi: 1.18 },
      { label: 'Polimerases', target: [-1.2, 0, 0], radius: 6.0, theta: -0.35, phi: 1.22 },
      { label: 'Topoisomerase', target: [2.2, 0, 0], radius: 6.2, theta: 0.58, phi: 1.12, advancedOnly: true }
    ]
  };

  updateReplication3dState(group, opts, THREE, matBank);
  return group;
}

export function updateReplication3dState(group, opts = {}, THREE = null, matBank = null) {
  if (!group?.userData?.actors) return;
  const ud = group.userData;
  const T = THREE || ud._THREE;
  const mb = matBank || ud._matBank;
  if (!T || !mb) return;

  const A = ud.actors;
  const pal = mb.palette;
  const seq = ud.seq;
  const n = ud.n;
  const isEuk = ud.isEuk;
  const isBasic = ud.detailLevel === 'basic';
  const p = Math.max(0, Number(opts.progress ?? ud.progress ?? 0));
  const mismatchCol = opts.mismatchCol ?? ud.mismatchCol ?? -1;
  ud.progress = p;
  ud.mismatchCol = mismatchCol;
  if (opts.wildDna !== undefined) ud.wildDna = String(opts.wildDna || '');
  if (opts.trombone !== undefined) ud.trombone = Boolean(opts.trombone);

  const dx = BDNA_CONST.dx;
  const xOrigin = -(n - 1) * dx * 0.5;
  const xMax = xOrigin + (n - 1) * dx;
  const helixR = BDNA_CONST.helixR;
  const phaseGap = BDNA_CONST.phaseGap;

  // Respeitar direção da forquilha sem espelhar quiralidade do B-DNA (rotação Y preserva hélice destra!)
  const dirSign = (opts.forkDir || ud.forkDir) === 'left' ? -1 : 1;
  group.scale.x = 1;
  group.rotation.y = dirSign < 0 ? Math.PI : 0;

  const okLen = isEuk ? 3 : 4;
  const limits = computeReplicationStepLimits(n, okLen);
  // Progresso 100% contínuo: 0..1 entrada na origem; 1..(n+1) abertura contínua; >completeOpen maturação Okazaki
  const entryT = smoothstep(0, 1, p);
  const forkFloat = clamp(Math.max(0, p - 1), 0, n + 1.5);
  const forkX = xOrigin + clamp(forkFloat, 0, n - 0.5) * dx;
  const topoX = Math.min(xMax, forkX + 3.05);
  const matT = remap(p, limits.completeOpen - 0.4, limits.maxPos);
  const forkDoneExit = remap(p, limits.completeOpen, limits.maxPos - 0.35);

  // Construção contínua das fitas parentais + superenrolamento positivo (+ΔLk) entre forkX e topoX
  const topPts = [];
  const botPts = [];
  const leadPts = [];
  const lagPts = [];
  const baseCol = {
    A: new T.Color(pal.basic),
    T: new T.Color(pal.apolar),
    C: new T.Color(pal.success),
    G: new T.Color(pal.acid)
  };
  const mutCol = new T.Color(pal.danger);

  const purItems = [];
  const pyrItems = [];
  const hbSegs = [];
  const poPts = [];
  const basisMtx = new T.Matrix4();
  const upRef = new T.Vector3(0, 1, 0);

  let phiAcc = 0;
  let mutPt = null;
  const daughterR = BDNA_CONST.daughterR;
  for (let i = 0; i < n; i++) {
    const x = xOrigin + i * dx;
    // Abertura contínua suave sem saltos discretos!
    const openDepth = forkFloat > 0.02 ? smoothstep(i - 0.75, i + 2.1, forkFloat) : 0;
    // Reenrolamento semiconservativo em 2 duplas-hélices filhas atrás das polimerases!
    const rewind = openDepth > 0.5 ? clamp(smoothstep(i + 2.4, i + 5.6, forkFloat) + matT * 0.95, 0, 1) : 0;
    const dAng = i * ((2 * Math.PI) / 10.5);
    // Superenrolamento positivo (+ΔLk) estritamente entre forquilha e Topoisomerase
    const inStrain = entryT > 0.1 && x > forkX + 0.35 && x < topoX - 0.25 && forkDoneExit < 0.85;
    const twistStep = inStrain ? ((2 * Math.PI) / 5.8) : ((2 * Math.PI) / 10.5);
    phiAcc += twistStep;
    const writheY = inStrain ? Math.sin((x - forkX) * 2.2 - p * 2.0) * 0.18 * entryT : 0;

    let topP;
    let botP;
    if (openDepth > 0.01) {
      const closedTop = new T.Vector3(x, Math.cos(phiAcc) * helixR + writheY, Math.sin(phiAcc) * helixR);
      const closedBot = new T.Vector3(x, Math.cos(phiAcc + phaseGap) * helixR + writheY, Math.sin(phiAcc + phaseGap) * helixR);
      const spreadY = 1.25 + openDepth * 1.45;
      const zW = Math.sin(i * 0.45) * 0.20 * (1 - openDepth * 0.5);
      const openTop = new T.Vector3(x, spreadY, zW);
      const openBot = new T.Vector3(x, -spreadY, -zW);
      const rewTop = new T.Vector3(x, 2.05 + Math.cos(dAng) * daughterR, Math.sin(dAng) * daughterR);
      const rewBot = new T.Vector3(x, -2.05 + Math.cos(dAng + phaseGap) * daughterR, Math.sin(dAng + phaseGap) * daughterR);
      topP = closedTop.lerp(openTop, openDepth).lerp(rewTop, rewind);
      botP = closedBot.lerp(openBot, openDepth).lerp(rewBot, rewind);
    } else {
      topP = new T.Vector3(x, Math.cos(phiAcc) * helixR + writheY, Math.sin(phiAcc) * helixR);
      botP = new T.Vector3(x, Math.cos(phiAcc + phaseGap) * helixR + writheY, Math.sin(phiAcc + phaseGap) * helixR);
    }
    topPts.push(topP);
    botPts.push(botP);

    const b1 = seq[i] || 'A';
    const b2 = COMP[b1] || 'T';
    const isWbMut = Boolean(ud.wildDna && ud.wildDna[i] && ud.wildDna[i] !== b1);
    const isMismatchHere = mismatchCol === i;
    const isMut = isWbMut || isMismatchHere;

    const pushPair = (pA, pB, cA, cB, alphaScale = 1) => {
      if (alphaScale <= 0.05) return;
      const dir = new T.Vector3().subVectors(pB, pA);
      const dist = dir.length();
      if (dist < 0.1) return;
      dir.normalize();
      const perp = new T.Vector3().crossVectors(dir, new T.Vector3(1, 0, 0));
      if (perp.lengthSq() < 1e-4) perp.crossVectors(dir, upRef);
      perp.normalize();
      const pNorm = new T.Vector3().crossVectors(perp, dir).normalize();
      basisMtx.makeBasis(dir, pNorm, perp);
      const q = new T.Quaternion().setFromRotationMatrix(basisMtx);
      const isPurA = cA === 'A' || cA === 'G';
      const split = isBasic ? 0.50 : (isPurA ? 0.58 : 0.42);
      const mid = new T.Vector3().lerpVectors(pA, pB, split);
      const lenA = Math.max(0.12, pA.distanceTo(mid) - 0.08) * alphaScale;
      const lenB = Math.max(0.12, pB.distanceTo(mid) - 0.08) * alphaScale;
      const itA = { pos: new T.Vector3().addVectors(pA, mid).multiplyScalar(0.5), q, sc: new T.Vector3(lenA, 0.11, isPurA ? 0.34 : 0.24), col: isMut ? mutCol : (baseCol[cA] || baseCol.A) };
      const itB = { pos: new T.Vector3().addVectors(pB, mid).multiplyScalar(0.5), q, sc: new T.Vector3(lenB, 0.11, !isPurA ? 0.34 : 0.24), col: isMut ? mutCol : (baseCol[cB] || baseCol.T) };
      if (isPurA) { purItems.push(itA); pyrItems.push(itB); } else { pyrItems.push(itA); purItems.push(itB); }
      if (!isBasic && alphaScale > 0.45) {
        const hc = (cA === 'G' || cA === 'C') ? 3 : 2;
        for (let h = 0; h < hc; h++) {
          const off = (h - (hc - 1) / 2) * 0.085;
          hbSegs.push([
            mid.clone().addScaledVector(dir, -0.08).addScaledVector(perp, off),
            mid.clone().addScaledVector(dir, 0.08).addScaledVector(perp, off)
          ]);
        }
      }
    };

    if (openDepth < 0.38) {
      pushPair(topP, botP, b1, b2, 1 - openDepth * 1.4);
      if (isMismatchHere || (isWbMut && mismatchCol < 0 && !mutPt)) {
        mutPt = new T.Vector3().addVectors(topP, botP).multiplyScalar(0.5);
      }
    } else {
      const synthA = smoothstep(0.35, 0.78, openDepth);
      const flatLead = botP.clone().add(new T.Vector3(0, 0.56, 0.16));
      const rewLead = new T.Vector3(x, -2.05 + Math.cos(dAng) * daughterR, Math.sin(dAng) * daughterR);
      const leadP = flatLead.lerp(rewLead, rewind);
      leadPts.push(leadP);
      pushPair(botP, leadP, b2, b1, synthA);
      if (isMismatchHere || (isWbMut && mismatchCol < 0 && !mutPt)) {
        mutPt = new T.Vector3().addVectors(botP, leadP).multiplyScalar(0.5);
      }

      const lagOpen = smoothstep(i + 0.6, i + 2.4, forkFloat);
      if (lagOpen > 0.12) {
        const flatLag = topP.clone().add(new T.Vector3(0, -0.56, -0.16));
        const rewLag = new T.Vector3(x, 2.05 + Math.cos(dAng + phaseGap) * daughterR, Math.sin(dAng + phaseGap) * daughterR);
        const lagP = flatLag.lerp(rewLag, rewind);
        lagPts.push(lagP);
        pushPair(topP, lagP, b1, b2, lagOpen);
      }
    }
  }

  // Nós fosfato integrados SOBRE o ponto médio entre pares consecutivos (nunca flutuando fora!)
  if (A.poInst) {
    for (let i = 0; i < n - 1; i++) {
      poPts.push(new T.Vector3().addVectors(topPts[i], topPts[i + 1]).multiplyScalar(0.5));
      poPts.push(new T.Vector3().addVectors(botPts[i], botPts[i + 1]).multiplyScalar(0.5));
    }
  }

  // Atualizar tubos e InstancedMeshes in-place (segs fixos preservam cache _tubeSig!)
  updateCurveTubeGeometry(T, A.topTube, topPts, 0.125, n * 3, 9);
  updateCurveTubeGeometry(T, A.botTube, botPts, 0.125, n * 3, 9);
  updateCurveTubeGeometry(T, A.leadTube, leadPts, 0.11, n * 3, 8);
  updateCurveTubeGeometry(T, A.lagTube, lagPts, 0.105, n * 3, 8);

  const mtx = new T.Matrix4();
  const qId = new T.Quaternion();
  const zeroSc = new T.Vector3(0, 0, 0);
  const zeroPos = new T.Vector3(0, 0, 0);
  const writePlates = (inst, list) => {
    const lim = inst.count;
    for (let i = 0; i < lim; i++) {
      if (i < list.length) {
        const it = list[i];
        mtx.compose(it.pos, it.q, it.sc);
        inst.setMatrixAt(i, mtx);
        inst.setColorAt(i, it.col);
      } else {
        mtx.compose(zeroPos, qId, zeroSc);
        inst.setMatrixAt(i, mtx);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  };
  writePlates(A.purInst, purItems);
  writePlates(A.pyrInst, pyrItems);

  for (let i = 0; i < A.hbInst.count; i++) {
    if (i < hbSegs.length) {
      placeCylinderMatrix(T, mtx, hbSegs[i][0], hbSegs[i][1], 0.022);
      A.hbInst.setMatrixAt(i, mtx);
    } else {
      mtx.compose(zeroPos, qId, zeroSc);
      A.hbInst.setMatrixAt(i, mtx);
    }
  }
  A.hbInst.instanceMatrix.needsUpdate = true;

  if (A.poInst) {
    const pSc = new T.Vector3(0.11, 0.11, 0.11);
    for (let i = 0; i < A.poInst.count; i++) {
      if (i < poPts.length) mtx.compose(poPts[i], qId, pSc);
      else mtx.compose(zeroPos, qId, zeroSc);
      A.poInst.setMatrixAt(i, mtx);
    }
    A.poInst.instanceMatrix.needsUpdate = true;
  }

  // Posição contínua suave das pontas das fitas líder e tardia (sem saltos discretos ao cruzar cada base!)
  const leadTipFloat = clamp(forkFloat - 1.15, 0, Math.max(0, leadPts.length - 1));
  const lagTipFloat = clamp(forkFloat - 1.85, 0, Math.max(0, lagPts.length - 1));
  const smoothLeadPt = leadPts.length ? sampleContinuousStrandPoint(T, leadPts, leadTipFloat) : new T.Vector3(forkX - 1.45, -1.95, 0.18);
  const smoothLagPt = lagPts.length ? sampleContinuousStrandPoint(T, lagPts, lagTipFloat) : new T.Vector3(forkX - 1.75, 1.95, -0.16);

  // Laço Trombone + Primer RNA dourado + SSB/RPA
  if (ud.trombone && lagPts.length >= 3 && matT < 0.75) {
    const anchor = smoothLagPt;
    const back = sampleContinuousStrandPoint(T, lagPts, Math.max(0, lagTipFloat - 2.2));
    const loopPts = [
      anchor.clone(),
      anchor.clone().add(new T.Vector3(0.45, 0.92, 0.85)),
      anchor.clone().add(new T.Vector3(-0.75, 1.32, 1.05)),
      anchor.clone().add(new T.Vector3(-1.35, 0.45, 0.45)),
      back.clone()
    ];
    updateCurveTubeGeometry(T, A.tromboneTube, loopPts, 0.085, 24, 7);
    A.ssbMeshes.forEach((ssb, idx) => {
      const vis = idx < 3 && forkDoneExit < 0.7;
      ssb.visible = vis;
      if (vis) ssb.position.copy(loopPts[idx + 1]);
    });
  } else {
    A.tromboneTube.visible = false;
    A.ssbMeshes.forEach((s) => { s.visible = false; });
  }

  // Primers RNA dourados ancorados nos inícios fixos 5' (k * okLen) de cada fragmento de Okazaki
  if (!isBasic && lagPts.length >= 2 && matT < 0.72) {
    const fixedStarts = [];
    for (let sIdx = 0; sIdx + 1 < lagPts.length; sIdx += okLen) {
      fixedStarts.push(sIdx);
    }
    const recentStarts = fixedStarts.slice(-3);
    A.primerTubes.forEach((ptube, k) => {
      const sIdx = recentStarts[k];
      if (sIdx !== undefined && sIdx + 1 < lagPts.length && matT < 0.72 - k * 0.16) {
        const p0 = lagPts[sIdx].clone().add(new T.Vector3(0, 0.03, 0.03 * dirSign));
        const p1 = lagPts[sIdx + 1].clone().add(new T.Vector3(0, 0.03, 0.03 * dirSign));
        updateCurveTubeGeometry(T, ptube, [p0, p1], 0.145, 10, 8);
      } else {
        ptube.visible = false;
      }
    });
    A.nickDots.forEach((nd, k) => {
      const sIdx = recentStarts[k];
      const vis = sIdx !== undefined && sIdx > 0 && matT < 0.82 - k * 0.12;
      nd.visible = vis;
      if (vis) nd.position.copy(lagPts[sIdx]);
    });
  } else {
    A.primerTubes.forEach((ptube) => { ptube.visible = false; });
    A.nickDots.forEach((nd) => { nd.visible = false; });
  }

  // Onda helicoidal de tensão torsional (+ΔLk) entre Forquilha e Topoisomerase
  const strainSpan = topoX - forkX;
  const showStrain = entryT > 0.15 && strainSpan > 1.15 && forkDoneExit < 0.8;
  A.torsionGroup.visible = showStrain;
  if (showStrain && A.torTube) {
    const tPts = [];
    for (let k = 0; k <= 20; k++) {
      const f = k / 20;
      const ang = f * Math.PI * 5.2 + p * 0.7;
      tPts.push(new T.Vector3(forkX + 0.35 + f * (strainSpan - 0.65), Math.cos(ang) * 1.12, Math.sin(ang) * 1.12));
    }
    updateCurveTubeGeometry(T, A.torTube, tPts, 0.055, 32, 7);
  }

  // Ancorar rótulo de Origem no 1º par e rótulo de Pares de Bases no B-DNA intacto à direita
  if (A.originAnchor && topPts.length) {
    A.originAnchor.position.copy(topPts[0]);
  }
  if (A.bpAnchor && topPts.length && botPts.length) {
    const bpIdx = Math.min(n - 1, Math.max(0, Math.round(clamp(forkFloat + 3, 1, n - 1))));
    A.bpAnchor.position.lerpVectors(topPts[bpIdx], botPts[bpIdx], 0.5);
  }
  // Setas direcionais 5'->3' nas extremidades nascentes
  if (A.leadArrow) {
    A.leadArrow.visible = leadPts.length >= 2 && forkDoneExit < 0.85;
    if (A.leadArrow.visible) A.leadArrow.position.copy(leadPts[leadPts.length - 1]).add(new T.Vector3(0.28, 0, 0));
  }
  if (A.lagArrow) {
    A.lagArrow.visible = lagPts.length >= 2 && forkDoneExit < 0.85;
    if (A.lagArrow.visible) A.lagArrow.position.copy(lagPts[0]).add(new T.Vector3(-0.28, 0, 0));
  }
  if (A.telomeraseGroup) {
    A.telomeraseGroup.position.set(xMax + 0.9, 2.05, 0.25);
  }
  // Atualizar focusPresets dinamicamente acompanhando o avanço da forquilha!
  if (Array.isArray(ud.focusPresets) && ud.focusPresets.length >= 4) {
    ud.focusPresets[1].target = [forkX * dirSign, 0, 0];
    ud.focusPresets[2].target = [(forkX - 1.45) * dirSign, 0, 0];
    ud.focusPresets[3].target = [topoX * dirSign, 0, 0];
  }

  // Posicionamento & Entrada/Saída Coreografada de TODAS as Enzimas do Replissoma
  applyActorPresence(A.helicaseGroup, entryT, forkDoneExit, {
    basePos: [forkX, 0, 0],
    enterOffset: [-1.8, 2.8, 0.5],
    exitOffset: [2.2, 2.6, 0]
  });

  applyActorPresence(A.topoGroup, smoothstep(0.15, 0.95, p), forkDoneExit, {
    basePos: [topoX, 0, 0],
    enterOffset: [2.5, 2.2, 0],
    exitOffset: [3.2, 1.8, 0]
  });

  const leadAnchor = new T.Vector3(Math.min(forkX - 1.25, smoothLeadPt.x - 0.28), smoothLeadPt.y - 0.12, smoothLeadPt.z);
  const polEnter = smoothstep(0.6, 1.8, p);
  applyActorPresence(A.polLeadGroup, polEnter, forkDoneExit, {
    basePos: [leadAnchor.x, leadAnchor.y, leadAnchor.z],
    enterOffset: [-1.2, -1.8, 0.4],
    exitOffset: [0, -2.4, 0.4]
  });

  const lagAnchor = new T.Vector3(Math.min(forkX - 1.55, smoothLagPt.x - 0.28), smoothLagPt.y + 0.12, smoothLagPt.z);
  const lagPolEnter = smoothstep(1.4, 2.6, p);
  applyActorPresence(A.polLagGroup, lagPolEnter, forkDoneExit, {
    basePos: [lagAnchor.x, lagAnchor.y, lagAnchor.z],
    enterOffset: [-1.2, 1.8, 0.4],
    exitOffset: [0, 2.4, 0.4]
  });
  A.polLagGroup.rotation.z = Math.PI;

  // Clamp Loader recuado atrás do plano do DNA (multiplicado por dirSign para não ocluir a forquilha em forkDir==='left'!)
  applyActorPresence(A.loaderMesh, lagPolEnter, forkDoneExit, {
    basePos: [(leadAnchor.x + lagAnchor.x) * 0.5 - 0.25, 0, -0.78 * dirSign],
    enterOffset: [-1.4, 0, -1.2 * dirSign],
    exitOffset: [-1.4, 0, -1.2 * dirSign]
  });

  // Primase acoplada DIRETAMENTE sobre o molde da fita tardia logo atrás da helicase (suave sem saltos!)
  const okPhase = (forkFloat % okLen) / okLen;
  const primEnter = forkFloat > 0.8 ? smoothstep(0.0, 0.25, okPhase) : 0;
  const primExit = smoothstep(0.45, 0.72, okPhase) + forkDoneExit;
  const primBaseY = lagPts.length ? smoothLagPt.y + 0.35 : 1.75;
  applyActorPresence(A.primaseGroup, primEnter, clamp(primExit, 0, 1), {
    basePos: [forkX - 0.72, primBaseY, 0.22 * dirSign],
    enterOffset: [0.25, 0.65, 0.22 * dirSign],
    exitOffset: [-0.35, 0.85, 0.22 * dirSign]
  });

  // DNA Ligase entra na maturação selando nicks na fita tardia
  const ligEnter = smoothstep(0.1, 0.55, matT);
  const ligExit = smoothstep(0.85, 1.0, matT);
  const ligX = lagPts.length ? lagPts[Math.floor(lagPts.length * 0.5)].x : 0;
  applyActorPresence(A.ligaseGroup, ligEnter, ligExit, {
    basePos: [ligX, 1.95, 0],
    enterOffset: [0, 2.2, 0.4],
    exitOffset: [0, 2.4, 0.4]
  });

  // dNTPs voando continuamente para Pol Líder e Pol Tardia
  const showDntp = polEnter > 0.3 && forkDoneExit < 0.7;
  A.dntpDots.forEach((d, k) => {
    d.visible = showDntp;
    if (!showDntp) return;
    const isLag = k >= 3;
    const target = isLag ? lagAnchor : leadAnchor;
    const u = ((p * 0.85 + (k % 3) * 0.33) % 1);
    const signY = isLag ? 1 : -1;
    d.position.set(
      target.x + 1.5 * (1 - u),
      target.y + signY * 1.4 * (1 - u),
      target.z + 0.75 * (1 - u)
    );
  });

  // Marcador de mutação/mismatch (ancorado sobre o par de bases real, nunca no vazio y=0!)
  A.mutMarker.visible = Boolean(mutPt);
  if (mutPt) {
    A.mutMarker.position.copy(mutPt);
    if (A.mutMarker.userData?.pickMeta) {
      A.mutMarker.userData.pickMeta.kind = (opts.mismatchPhase === 'waiting' || opts.mismatchWaiting) ? 'exo-fix' : 'mut';
    }
  }
}

export function updateReplication3dFrame(group, dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  if (group.userData.helicaseGroup?.visible) {
    group.userData.helicaseGroup.rotation.x += dt * 1.65;
  }
  const topo = group.userData.topoGroup;
  if (topo?.visible) {
    if (topo.userData.jawTop) {
      const chomp = Math.sin(t * 4.2) * 0.16;
      topo.userData.jawTop.position.y = 0.96 + chomp;
      topo.userData.jawBot.position.y = -0.96 - chomp;
    }
    if (topo.userData.atpGate) {
      topo.userData.atpGate.scale.setScalar(1 + Math.sin(t * 6.5) * 0.22);
    }
  }
  if (group.userData.polLeadGroup?.visible && group.userData.polLeadGroup.userData.fingers) {
    group.userData.polLeadGroup.userData.fingers.rotation.z = Math.sin(t * 5.2) * 0.12;
  }
  if (group.userData.polLagGroup?.visible && group.userData.polLagGroup.userData.fingers) {
    group.userData.polLagGroup.userData.fingers.rotation.z = Math.sin(t * 5.2 + 1.5) * 0.12;
  }
  const torRings = group.userData.actors?.torsionRings;
  if (torRings && group.userData.actors?.torsionGroup?.visible) {
    torRings.forEach((r, idx) => {
      r.rotation.x += dt * (2.6 + idx * 0.4);
      r.scale.setScalar(1 + Math.sin(t * 5 + idx * 1.2) * 0.06);
    });
  }
}
