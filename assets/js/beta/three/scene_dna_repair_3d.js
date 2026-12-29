/**
 * assets/js/beta/three/scene_dna_repair_3d.js
 * Expansão E5: Reparo de DNA (NER, MMR, BER, HR, NHEJ) & Letalidade Sintética (BRCA1/2 × PARPi) em 3D:
 * - Distorção física real do B-DNA: dobra ~30° por dímero de timina UV (NER), bolha mismatch (MMR),
 *   base oxidada ejetada 8-oxoG (BER), quebra dupla DSB + anéis Ku70/Ku80 (NHEJ),
 *   invasão de fita D-loop por filamento RAD51/BRCA2 (HR) e PARP1-trapping em Letalidade Sintética!
 */

import { buildOrganicSurfaceGeometry, addDnaBasePairVisuals } from './mol_primitives_3d.js';

export function getDnaRepair3dTopologyKey(opts = {}) {
  return `${opts.pathway || 'MMR'}|${opts.brcaStatus || 'wt'}|${opts.parpi ? 1 : 0}|${opts.detailLevel || 'intermediate'}`;
}

export function buildDnaRepair3dScene(THREE, opts = {}, matBank) {
  const {
    pathway = 'MMR',
    brcaStatus = 'wt',
    parpi = false,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const pw = String(pathway || 'MMR').toUpperCase();
  const isLethal = parpi && brcaStatus === 'hom';

  // 1. Dupla-hélice B-DNA com distorção física específica da lesão!
  const n = 24;
  const dx = 0.46;
  const x0 = -(n - 1) * dx * 0.5;
  const seq = 'ATGGCCCTTTGGATGCGCCTCCTG';
  const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

  const isDsb = pw === 'HR' || pw === 'NHEJ' || isLethal;
  const leftA = []; const leftB = [];
  const rightA = []; const rightB = [];
  const pairsData = [];

  for (let i = 0; i < n; i++) {
    const xBase = x0 + i * dx;
    const isBreakGap = isDsb && (i === 11 || i === 12);
    if (isBreakGap) continue;
    const shiftX = isDsb ? (i < 11 ? -0.55 : 0.55) : 0;
    const x = xBase + shiftX;
    // Dobra física de ~30° no eixo do DNA em NER (dímero de timina UV)!
    const kinkY = pw === 'NER' ? (1.25 - Math.abs(i - 11.5) * 0.14) : 0;
    // Bulge local em MMR (mismatch)
    const bulge = pw === 'MMR' && Math.abs(i - 11.5) < 2.2 ? 0.36 : 0;
    const ang = i * 0.60;
    const r = 0.64 + bulge;
    const pA = new THREE.Vector3(x, Math.cos(ang) * r + kinkY, Math.sin(ang) * r);
    const pB = new THREE.Vector3(x, Math.cos(ang + 2.25) * r + kinkY, Math.sin(ang + 2.25) * r);

    if (i < 11 || !isDsb) { leftA.push(pA); leftB.push(pB); }
    else { rightA.push(pA); rightB.push(pB); }

    const b1 = seq[i % seq.length];
    const isLesion = (i === 11 || i === 12) && !isDsb;
    pairsData.push({ pA, pB, b1, b2: COMP[b1], isMut: isLesion });
  }

  const addTube = (pts, mat) => {
    if (pts.length >= 2) group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.10, 8, false), mat));
  };
  addTube(leftA, matBank.backbone);
  addTube(leftB, matBank.chains[1]);
  if (isDsb) {
    addTube(rightA, matBank.backbone);
    addTube(rightB, matBank.chains[1]);
  }
  addDnaBasePairVisuals(THREE, group, pairsData, matBank, { detailLevel });

  // 2. Maquinaria Enzimática específica da via + Letalidade Sintética (PARP1-trapping)
  const enzGroup = new THREE.Group();
  enzGroup.userData.animRole = 'repair-enz';
  let mainLabel = 'Complexo de Reparo';
  let subLabel = pw;

  if (parpi) {
    // PARP1 aprisionada ("PARP-trapping") sobre a lesão + sinal de colapso se BRCA homozigoto!
    const parp = new THREE.Mesh(
      buildOrganicSurfaceGeometry(THREE, [
        { dir: [0.8, 0.6, 0], r: 0.92, sharp: 1.8 },
        { dir: [-0.8, -0.5, 0.2], r: 0.85, sharp: 1.8 }
      ], isBasic ? 1 : 2),
      matBank.makeBioDomainMat(pal.danger, { roughness: 0.34, sheen: 0.48, vertexColors: true, allowClip: false })
    );
    parp.position.set(0, 0.35, 0.35);
    parp.userData = { pickable: true, pickMeta: { kind: 'parp', label: isLethal ? 'PARP1 Aprisionada + BRCA⁻/⁻ → DSB Letal!' : 'PARP1 Inibida (resgatada por HR BRCA+)', title: 'PARP1-Trapping (Olaparibe)', subtitle: isLethal ? 'Letalidade Sintética Ativa' : 'Célula Normal Resgatada por HR', body: 'O inibidor aprisiona PARP1 no DNA bloqueando SSBR/BER; sem BRCA1/2 funcional (HR), a forquilha colapsa em DSB letal.' } };
    const drug = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), matBank.atpGlow);
    drug.position.set(0.55, 0.72, 0.78);
    enzGroup.add(parp, drug);
    mainLabel = isLethal ? 'Letalidade Sintética (PARPi + BRCA⁻/⁻)' : 'PARP1-Trapping (HR Resgata)';
  } else if (pw === 'NER') {
    // Dímero de timina UV (placa dourada) + complexo XPC/TFIIH abraçando a dobra de 30°
    const uvDimer = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.32, 0.36), matBank.atpGlow);
    uvDimer.position.set(0, 1.35, 0.2);
    const xpc = new THREE.Mesh(
      buildOrganicSurfaceGeometry(THREE, [{ dir: [0.9, 0.5, -0.2], r: 1.05, sharp: 1.7 }, { dir: [-0.9, -0.5, -0.2], r: 0.95, sharp: 1.7 }], 2),
      matBank.makeBioDomainMat(pal.accent, { roughness: 0.38, sheen: 0.45, vertexColors: true, allowClip: false })
    );
    xpc.position.set(0, 1.05, -0.55);
    enzGroup.add(uvDimer, xpc);
    mainLabel = 'NER (XPC/TFIIH · Dobra UV 30°)';
  } else if (pw === 'BER') {
    // Base oxidada (8-oxoG) ejetada ("base flipping") + DNA Glicosilase
    const flipped = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), matBank.hbVal6);
    flipped.position.set(0, 1.25, 0.38);
    const glyc = new THREE.Mesh(
      buildOrganicSurfaceGeometry(THREE, [{ dir: [0, 0.8, 0.2], r: 0.88, sharp: 1.8 }], 2),
      matBank.makeBioDomainMat(pal.success, { roughness: 0.36, sheen: 0.45, vertexColors: true, allowClip: false })
    );
    glyc.position.set(0, 1.45, -0.25);
    enzGroup.add(flipped, glyc);
    mainLabel = 'BER (DNA Glicosilase · Base Flipping)';
  } else if (pw === 'NHEJ') {
    // Anéis Ku70/Ku80 abraçando as duas pontas DSB para união direta
    const kuGeo = new THREE.TorusGeometry(0.82, 0.16, 10, 24);
    const kuMat = matBank.makeBioDomainMat(pal.warn, { roughness: 0.35, sheen: 0.45, vertexColors: false, allowClip: false });
    const kuL = new THREE.Mesh(kuGeo, kuMat);
    kuL.rotation.y = Math.PI / 2;
    kuL.position.set(-0.92, 0, 0);
    const kuR = kuL.clone();
    kuR.position.set(0.92, 0, 0);
    enzGroup.add(kuL, kuR);
    mainLabel = 'NHEJ (Anéis Ku70/Ku80 · Ligase IV)';
  } else if (pw === 'HR') {
    // Filamento helicoidal RAD51/BRCA2 + cromátide-irmã molde abaixo (invasão D-loop!)
    const sisterPts = Array.from({ length: 14 }, (_, k) => new THREE.Vector3(-4.2 + k * 0.65, -2.05 + Math.sin(k * 0.6) * 0.22, Math.cos(k * 0.6) * 0.22));
    addTube(sisterPts, matBank.chains[4]);
    const radGeo = new THREE.SphereGeometry(0.24, 12, 10);
    for (let k = 0; k < 6; k++) {
      const m = new THREE.Mesh(radGeo, matBank.chains[0]);
      m.position.set(-0.95 + k * 0.38, -0.35 - Math.sin((k / 5) * Math.PI) * 1.15, 0.28);
      enzGroup.add(m);
    }
    mainLabel = 'HR (BRCA2/RAD51 · Invasão D-Loop)';
  } else {
    // MMR: Anel MutS/MutL reconhecendo distorção de mismatch
    const mutS = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.24, 12, 28), matBank.makeBioDomainMat(pal.strandLead, { roughness: 0.36, sheen: 0.48, vertexColors: false, allowClip: false }));
    mutS.rotation.y = Math.PI / 2;
    enzGroup.add(mutS);
    mainLabel = 'MMR (MutS/MutL · Mismatch)';
  }

  group.add(enzGroup);
  group.userData.annotations = [
    { id: 'rep-main', anchor: [0, 1.55, 0.2], label: mainLabel, basicLabel: subLabel, colorHex: isLethal ? pal.danger : pal.accent, priority: 1 },
    { id: 'rep-dna', anchor: [-3.2, 0.85, 0.2], label: isDsb ? 'Quebra Dupla (DSB)' : 'B-DNA com Lesão', basicLabel: 'DNA Lesionado', colorHex: pal.strandLead, priority: 1 }
  ];
  group.userData.legend = [
    { label: 'B-DNA', colorHex: pal.strandLead },
    { label: isLethal ? 'PARPi + BRCA⁻/⁻' : pw, colorHex: isLethal ? pal.danger : pal.accent },
    { label: 'Lesão', colorHex: pal.danger }
  ];
  return group;
}

export function updateDnaRepair3dFrame(group, _dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  group.children.forEach((c) => {
    if (c.userData?.animRole === 'repair-enz') c.position.y = Math.sin(t * 2.2) * 0.08;
  });
}
