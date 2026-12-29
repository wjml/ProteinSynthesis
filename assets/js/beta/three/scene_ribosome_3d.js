/**
 * assets/js/beta/three/scene_ribosome_3d.js
 * Cena Three.js 3D Cinematográfica da Tradução Ribossomal 70S/80S (v169):
 * - Ribossomo esculpido estilo ChimeraX (buildRibosomeSculptedGroup: câmara frontal aberta,
 *   Protuberância Central, Braço L1 articulável, Haste P, rRNA 28S/23S, PTC dourado, túnel + Corte Transversal)
 * - Fita de RNAm real com placas de bases dos códons (A/U/C/G) deslizando continuamente 1 códon por translocação
 * - Ciclo completo em 3 sub-fases (subPhase ∈ [0..1]) com zero rebuilds:
 *   (1) tRNA em L + EF-Tu voa ao Sítio A (ou ricocheteia em rejeição estérica no Desafio tRNA),
 *   (2) PTC transfere ligação peptídica com rotação ratchet da 60S/50S,
 *   (3) Translocação: mRNA desliza à esquerda, A→P, P→E e Braço L1 ejeta o tRNA do Sítio E!
 */

import { getMolGeomPool } from './mol_geom_pool_3d.js';
import { buildTrnaLShape, buildBishopRibbonGeometry } from './mol_primitives_3d.js';
import {
  clamp,
  smoothstep,
  applyActorPresence,
  updateCurveTubeGeometry,
  buildRibosomeSculptedGroup
} from './mol_choreo_3d.js';

const DEFAULT_CODONS = ['AUG', 'GGC', 'CCU', 'GUG', 'GAU', 'GCC', 'UUG', 'UGA'];
const CODON_PITCH = 1.44;

export function getRibosome3dTopologyKey(opts = {}) {
  const codonSig = Array.isArray(opts.steps) && opts.steps.length
    ? opts.steps.map((s) => String(s?.codon || '')).join('')
    : 'default';
  return `${opts.org || 'euk'}|${codonSig}|${opts.polysome ? 1 : 0}|${opts.detailLevel || 'intermediate'}`;
}

export function buildRibosome3dScene(THREE, opts = {}, matBank) {
  const {
    org = 'euk',
    stepIdx = 0,
    steps = null,
    polysome = false,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const isEuk = org !== 'prok';
  const isBasic = detailLevel === 'basic';
  const pal = matBank.palette;
  const pool = getMolGeomPool(THREE);

  // 1. Ribossomo 80S/70S Esculpido (câmara frontal aberta + cobertura Fresnel cortável)
  const riboModel = buildRibosomeSculptedGroup(THREE, matBank, { isEuk, detailLevel });
  group.add(riboModel);

  // Modo Polissomo: 2 ribossomos adicionais alinhados a múltiplos exatos de CODON_PITCH (±3 códons) com peptídeos nascentes
  const polyGroup = new THREE.Group();
  if (polysome) {
    for (const [ox, sc, pepH] of [[-3 * CODON_PITCH, 0.76, 1.35], [3 * CODON_PITCH, 0.76, 0.55]]) {
      const twin = buildRibosomeSculptedGroup(THREE, matBank, { isEuk, detailLevel: 'basic' });
      twin.position.set(ox, 0, -0.12);
      twin.scale.setScalar(sc);
      const sprout = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, pepH, 8), matBank.apolar);
      sprout.position.set(0.12, 2.2 + pepH * 0.4, 0.12);
      twin.add(sprout);
      polyGroup.add(twin);
    }
    group.add(polyGroup);
  }

  // 2. Fita de mRNA real com trincas de bases (A/U/C/G) deslizando no canal de decodificação
  const codonList = (Array.isArray(steps) && steps.length)
    ? steps.map((s) => String(s?.codon || 'AUG').toUpperCase())
    : DEFAULT_CODONS;
  const totalCodons = Math.max(8, codonList.length + 2);
  const mrnaGroup = new THREE.Group();
  const mrnaLen = totalCodons * CODON_PITCH + 2.4;
  const mrnaPts = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const x = -2.8 + u * mrnaLen;
    mrnaPts.push(new THREE.Vector3(x, -0.46 + Math.sin(u * Math.PI * 4) * 0.06, 0.14));
  }
  mrnaGroup.add(new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mrnaPts), 64, 0.095, 9, false),
    matBank.chains[2]
  ));

  // Cap 5' (Euk) ou destaque Shine-Dalgarno (Prok) na extremidade 5' esquerda
  const cap5 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), isEuk ? matBank.atpGlow : matBank.chains[4]);
  cap5.position.set(-2.8, -0.46, 0.14);
  mrnaGroup.add(cap5);

  // Placas de bases reais (3 bases por códon ao longo de toda a fita mRNA!)
  const baseColMap = {
    A: new THREE.Color(pal.basic),
    U: new THREE.Color(pal.strandLag),
    C: new THREE.Color(pal.success),
    G: new THREE.Color(pal.acid)
  };
  const baseMat = matBank.basePlate || new (THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial)({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.06
  });
  const totalBases = codonList.length * 3;
  const baseGeo = THREE.BoxGeometry ? new THREE.BoxGeometry(0.11, 0.26, 0.16) : pool.cylUnit;
  const mrnaBasesInst = new THREE.InstancedMesh(baseGeo, baseMat, totalBases);
  const mtx = new THREE.Matrix4();
  const qId = new THREE.Quaternion();
  const scOne = new THREE.Vector3(1, 1, 1);
  for (let c = 0; c < codonList.length; c++) {
    const cod = codonList[c] || 'AUG';
    const cx = c * CODON_PITCH;
    for (let b = 0; b < 3; b++) {
      const idx = c * 3 + b;
      const ch = cod[b] || 'A';
      mtx.compose(new THREE.Vector3(cx + (b - 1) * 0.18, -0.30, 0.14), qId, scOne);
      mrnaBasesInst.setMatrixAt(idx, mtx);
      mrnaBasesInst.setColorAt(idx, baseColMap[ch] || baseColMap.A);
    }
  }
  mrnaBasesInst.instanceMatrix.needsUpdate = true;
  if (mrnaBasesInst.instanceColor) mrnaBasesInst.instanceColor.needsUpdate = true;
  mrnaGroup.add(mrnaBasesInst);
  group.add(mrnaGroup);

  // 3. 3 tRNAs em L esculpidos (E, P, A) + EF-Tu (fator de entrega) + tRNA rejeitado + eRF1 (STOP)
  const aaGeo = new THREE.SphereGeometry(0.24, 14, 12);
  const makeTrnaActor = (mainMat, accMat, siteId, label) => {
    const t = buildTrnaLShape(THREE, mainMat, {
      accentMat: accMat,
      baseMats: [matBank.basic, matBank.apolar, matBank.polar],
      detailLevel,
      scale: 1.04
    });
    const aa = new THREE.Mesh(aaGeo, matBank.polar);
    aa.position.set(0.80, 0.80, 0);
    aa.userData = {
      pickable: true,
      pickMeta: {
        kind: `trna_${siteId.toLowerCase()}`,
        label,
        title: `Sítio ${siteId}`,
        subtitle: label,
        body: 'tRNA em formato de L invertido pareando o anticódon ao mRNA e entregando o aminoácido no PTC.'
      }
    };
    t.add(aa);
    t.userData.aaMesh = aa;
    group.add(t);
    return t;
  };

  const trnaE = makeTrnaActor(matBank.backbone, matBank.coil, 'E', 'Sítio E (Saída · tRNA descarregado)');
  const trnaP = makeTrnaActor(matBank.chains[0], matBank.disulfide, 'P', 'Sítio P (Peptidil-tRNA)');
  const trnaA = makeTrnaActor(matBank.chains[1], matBank.hbVal6, 'A', 'Sítio A (Aminoacil-tRNA entrante)');

  // Fator de elongação EF-Tu / eEF1A escoltando o tRNA entrante
  const eftuMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 14, 12),
    matBank.makeBioDomainMat(pal.warn, { roughness: 0.34, sheen: 0.48, vertexColors: false })
  );
  eftuMesh.scale.set(1.2, 0.9, 0.9);
  eftuMesh.userData = {
    pickable: true,
    pickMeta: {
      kind: 'eftu',
      label: isEuk ? 'eEF1A · GTP (entrega aminoacil-tRNA)' : 'EF-Tu · GTP (entrega aminoacil-tRNA)',
      title: isEuk ? 'Fator eEF1A' : 'Fator EF-Tu',
      subtitle: 'Revisão cinética de pareamento',
      body: 'Escolta o tRNA até o Sítio A e hidrolisa GTP após confirmar o pareamento correto códon–anticódon.'
    }
  };
  group.add(eftuMesh);

  // tRNA de rejeição estérica (para o mini-jogo Desafio tRNA)
  const rejectTrna = buildTrnaLShape(THREE, matBank.hbVal6, { accentMat: matBank.danger ? matBank.acid : matBank.hbVal6, detailLevel: 'basic', scale: 0.96 });
  rejectTrna.visible = false;
  group.add(rejectTrna);

  // Fator de liberação eRF1/RF1 (aparece em códon STOP)
  const rfGroup = new THREE.Group();
  const rfMat = matBank.makeBioDomainMat(pal.danger, { roughness: 0.34, sheen: 0.45, vertexColors: false });
  const rfStem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.45, 10), rfMat);
  const rfHead = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), rfMat);
  rfHead.position.y = 0.72;
  rfGroup.add(rfStem, rfHead);
  rfGroup.visible = false;
  group.add(rfGroup);

  // 4. Cadeia polipeptídica emergente (ribbon + esferas coloridas pela bioquímica real)
  const pepRibbon = new THREE.Mesh(new THREE.BufferGeometry(), matBank.vertexRibbon);
  group.add(pepRibbon);
  const pepBeads = [];
  const maxBeads = 22;
  const beadGeo = new THREE.SphereGeometry(0.17, 12, 10);
  for (let i = 0; i < maxBeads; i++) {
    const b = new THREE.Mesh(beadGeo, matBank.apolar);
    b.visible = false;
    group.add(b);
    pepBeads.push(b);
  }

  // Pontes de hidrogênio temporárias entre códon e anticódon no Sítio A
  const codonHb = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.36, 6), matBank.hbondSolid);
  codonHb.position.set(1.44, -0.22, 0.14);
  codonHb.visible = false;
  group.add(codonHb);

  const ptcCol = pal.cbSafe ? '#e69f00' : '#eab308';
  group.userData = {
    _THREE: THREE,
    _matBank: matBank,
    isEuk,
    detailLevel,
    codonList,
    stepIdx,
    subPhase: 1,
    lastPepKey: '',
    largeSub: riboModel.userData.largeSub,
    ptc: riboModel.userData.ptc,
    trnaA,
    fitObject: polysome ? group : riboModel,
    supportsCutaway: true,
    cutawayOffset: 0.28,
    actors: {
      riboModel, mrnaGroup, trnaE, trnaP, trnaA, eftuMesh, rejectTrna, rfGroup, pepRibbon, pepBeads, codonHb
    },
    annotations: [
      { id: 'ribo-a', anchor: [2.05, 0.65, 0.22], dx: 64, dy: -8, label: "Sítio A (Entrada · 3')", basicLabel: 'Sítio A', colorHex: pal.strandLead, priority: 1, cameraFocus: { target: [1.44, 0.4, 0], radius: 5.0 } },
      { id: 'ribo-p', anchor: [0.12, 0.92, 0.35], dx: 58, dy: 24, label: 'Sítio P + PTC', basicLabel: 'Sítio P (Ligação)', colorHex: ptcCol, priority: 1, cameraFocus: { target: [0.12, 0.9, 0], radius: 5.0 } },
      ...(stepIdx > 0 ? [{ id: 'ribo-e', anchor: [-2.05, 0.72, 0.22], dx: -68, dy: 12, label: "Sítio E (Saída · 5')", colorHex: pal.muted, priority: 2 }] : []),
      { id: 'ribo-tun', anchor: [0.12, 2.78, 0.12], dx: -48, dy: -26, label: 'Túnel Polipeptídico (N→C)', basicLabel: 'Proteína Nascendo', colorHex: pal.apolar, priority: 1 }
    ],
    legend: [
      { label: isEuk ? '60S' : '50S', colorHex: pal.accent },
      { label: isEuk ? '40S' : '30S', colorHex: pal.strandLead },
      { label: "mRNA 5'→3'", colorHex: pal.strandLag },
      { label: 'PTC', colorHex: ptcCol }
    ],
    focusPresets: [
      { label: 'Visão Geral', target: [0, 0.45, 0], radius: 8.8 },
      { label: 'Sítio A', target: [1.44, 0.4, 0], radius: 5.0 },
      { label: 'Sítio P + PTC', target: [0.12, 0.9, 0], radius: 5.0 },
      { label: 'Túnel', target: [0.12, 2.4, 0], radius: 5.4, advancedOnly: true }
    ]
  };

  updateRibosome3dState(group, opts, THREE, matBank);
  return group;
}

export function updateRibosome3dState(group, opts = {}, THREE = null, matBank = null) {
  if (!group?.userData?.actors) return;
  const ud = group.userData;
  const T = THREE || ud._THREE;
  const mb = matBank || ud._matBank;
  if (!T || !mb) return;

  const A = ud.actors;
  const pal = mb.palette;
  const stepIdx = Math.max(0, Number(opts.stepIdx ?? ud.stepIdx ?? 0));
  const subPhase = clamp(Number(opts.subPhase ?? 1), 0, 1);
  const protein = Array.isArray(opts.protein) ? opts.protein : [];
  const steps = Array.isArray(opts.steps) ? opts.steps : null;
  const curStepObj = steps?.[stepIdx] || null;
  const isStop = Boolean(curStepObj?.kind === 'stop' || opts.done);
  const rejectAnim = opts.rejectAnim || null;

  ud.stepIdx = stepIdx;
  ud.subPhase = subPhase;

  // Sub-fases cinematográficas:
  // 0.00..0.34: Chegada tRNA + EF-Tu no Sítio A
  // 0.34..0.62: Transferência peptídica no PTC + ratchet 60S
  // 0.62..1.00: Translocação mRNA (-1 códon), A->P, P->E, ejeção E + Braço L1
  const arriveT = smoothstep(0.0, 0.34, subPhase);
  const bondT = smoothstep(0.34, 0.62, subPhase);
  const shiftT = smoothstep(0.62, 1.0, subPhase);

  // 1. mRNA desliza continuamente 1 códon para a esquerda na translocação!
  const codonOffset = stepIdx + shiftT;
  A.mrnaGroup.position.x = -codonOffset * CODON_PITCH;

  // 2. Rotação ratchet da Subunidade Maior + abertura do Braço L1 + dissociação no STOP final
  const largeSub = A.riboModel.userData.largeSub;
  const smallSub = A.riboModel.userData.smallSub;
  const l1Stalk = A.riboModel.userData.l1Stalk;
  const ptc = A.riboModel.userData.ptc;
  const doneSep = opts.done && opts.hasStop ? 0.55 : 0;
  largeSub.position.y = 1.38 + doneSep;
  smallSub.position.y = -1.26 - doneSep * 0.6;
  largeSub.rotation.y = Math.sin(bondT * Math.PI) * 0.11;
  if (l1Stalk) l1Stalk.rotation.z = shiftT * 0.34;
  if (ptc) ptc.scale.setScalar(1 + Math.sin(bondT * Math.PI) * 0.28);

  // 3. Posicionamento contínuo dos 3 tRNAs (E, P, A)
  const isInit = stepIdx === 0;
  const hasE = stepIdx > 0 && shiftT <= 0.90;
  if (hasE) {
    A.trnaE.visible = true;
    A.trnaE.position.set(-1.44 - shiftT * 2.15, 0.36 + shiftT * 1.05, 0.16);
    A.trnaE.rotation.y = 0.18 + shiftT * 0.55;
    A.trnaE.scale.setScalar(1.04 * (1 - shiftT * 0.65));
    A.trnaE.userData.aaMesh.visible = false;
  } else {
    A.trnaE.visible = false;
  }

  // Sítio P: na iniciação (stepIdx=0), Met-tRNAi acopla diretamente no Sítio P (Sítio A permanece vazio!)
  A.trnaP.visible = !opts.done;
  A.trnaP.position.set(isInit ? 0.0 : (0.0 - shiftT * 1.44), 0.36, 0.16);
  A.trnaP.rotation.y = isInit ? 0 : shiftT * 0.18;
  A.trnaP.userData.aaMesh.visible = isInit || bondT < 0.55;

  // Sítio A: vazio na Iniciação (stepIdx=0); tRNA entrante + EF-Tu na Elongação; eRF1 no STOP
  if (isInit && !isStop && !opts.done) {
    A.trnaA.visible = false;
    A.eftuMesh.visible = false;
    A.codonHb.visible = false;
    A.rfGroup.visible = false;
  } else if (!isStop && !opts.done) {
    A.rfGroup.visible = false;
    A.trnaA.visible = true;
    const ax = 1.44 + (1 - arriveT) * 2.35 - shiftT * 1.44;
    const ay = 0.36 + (1 - arriveT) * 1.85;
    A.trnaA.position.set(ax, ay, 0.16);
    A.trnaA.rotation.y = (Math.PI - 0.18) * (1 - shiftT);
    A.trnaA.userData.aaMesh.visible = true;
    A.codonHb.visible = arriveT > 0.72 && shiftT < 0.35;

    // EF-Tu escolta o tRNA na chegada e sai flutuando após o encaixe
    applyActorPresence(A.eftuMesh, smoothstep(0.0, 0.15, subPhase), smoothstep(0.28, 0.52, subPhase), {
      basePos: [ax + 0.55, ay + 0.75, 0.35],
      enterOffset: [1.4, 1.2, 0.4],
      exitOffset: [2.2, 1.8, 0.5]
    });
  } else {
    A.trnaA.visible = false;
    A.eftuMesh.visible = false;
    A.codonHb.visible = false;
    applyActorPresence(A.rfGroup, arriveT, 0, {
      basePos: [1.44, 0.42, 0.18],
      enterOffset: [1.8, 2.0, 0.5]
    });
  }

  // Rejeição estérica animada no mini-jogo Desafio tRNA
  if (rejectAnim && rejectAnim.t > 0 && rejectAnim.t < 1) {
    A.rejectTrna.visible = true;
    const bounce = Math.sin(rejectAnim.t * Math.PI);
    A.rejectTrna.position.set(1.44 + (1 - bounce) * 2.4, 0.55 + (1 - bounce) * 1.6, 0.42);
    A.rejectTrna.rotation.z = -bounce * 0.45;
  } else {
    A.rejectTrna.visible = false;
  }

  // 4. Cadeia polipeptídica emergindo do túnel (acoplada ao P/A durante transferência!)
  const pepLen = Math.max(2, Math.min(20, (protein.length || stepIdx || 3)));
  const anchorX = 0.12 + Math.sin(bondT * Math.PI) * 0.48;
  const liftY = opts.done && opts.hasStop ? 0.95 : 0;
  const pepPts = [new T.Vector3(anchorX, 1.05 + liftY, 0.16)];
  for (let i = 0; i < pepLen; i++) {
    const ang = i * 0.92 + stepIdx * 0.35;
    const rad = i < 4 ? 0.18 : (0.24 + Math.min(0.45, (i - 4) * 0.04));
    pepPts.push(new T.Vector3(
      0.12 + Math.cos(ang) * rad,
      1.32 + liftY + i * 0.24,
      0.08 + Math.sin(ang) * rad
    ));
  }
  const pepKey = `${stepIdx}|${Math.round(subPhase * 20)}|${pepLen}|${opts.done ? 1 : 0}`;
  if (pepPts.length >= 2 && pepKey !== ud.lastPepKey) {
    ud.lastPepKey = pepKey;
    const curve = new T.CatmullRomCurve3(pepPts);
    const segs = Math.min(80, pepPts.length * 4);
    const sampled = [];
    const styles = [];
    const col = new T.Color(pal.apolar);
    for (let s = 0; s <= segs; s++) {
      sampled.push(curve.getPoint(s / segs));
      styles.push({ w: 0.14, h: 0.065, flat: false, color: col });
    }
    const nextGeo = buildBishopRibbonGeometry(T, sampled, styles, 8);
    if (A.pepRibbon.geometry && !A.pepRibbon.geometry.userData?.pooled) A.pepRibbon.geometry.dispose?.();
    A.pepRibbon.geometry = nextGeo;
    A.pepRibbon.visible = true;
  }
  for (let i = 0; i < A.pepBeads.length; i++) {
    const bead = A.pepBeads[i];
    if (i < pepPts.length) {
      bead.visible = true;
      bead.position.copy(pepPts[i]);
      const res = protein[i];
      bead.material = mb.chemForType(res?.type || 'Apolar');
    } else {
      bead.visible = false;
    }
  }
}

export function updateRibosome3dFrame(group, dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  if (group.userData.ptc) group.userData.ptc.rotation.z += dt * 0.95;
  if (group.userData.actors?.riboModel?.userData?.pStalk) {
    group.userData.actors.riboModel.userData.pStalk.rotation.z = Math.sin(t * 2.1) * 0.08;
  }
}
