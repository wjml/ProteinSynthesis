/**
 * assets/js/beta/three/scene_operon_3d.js
 * Expansão E4: Operons lac & trp em 3D (Bancada Regulação + Atlas Cap. 10):
 * - Modo lac: Looping tetramérico de DNA por LacI (O1-O3), alosteria com alolactose,
 *   curvatura ~90° do DNA por CAP-cAMP e recrutamento da RNA Polimerase (todos os genótipos)
 * - Modo trp: Atenuação transcricional em trpL com Ribossomo 70S e formação física do
 *   grampo 2–3 (antiterminador, Trp baixo) vs. grampo 3–4 + poli-U (terminador, Trp alto)
 */

import { buildOrganicSurfaceGeometry, addDnaBasePairVisuals } from './mol_primitives_3d.js';
import { buildRnaPolClawGroup, buildRibosomeSculptedGroup } from './mol_choreo_3d.js';

export function getOperon3dTopologyKey(opts = {}) {
  const mode = opts.mode || 'lac';
  return `${mode}|${opts.repressorBound ? 1 : 0}|${opts.capActive ? 1 : 0}|${opts.trpHigh ? 1 : 0}|${opts.levelPct ?? 0}|${opts.detailLevel || 'intermediate'}`;
}

export function buildOperon3dScene(THREE, opts = {}, matBank) {
  const {
    mode = 'lac',
    repressorBound = true,
    capActive = true,
    trpHigh = false,
    levelPct = 0,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';

  if (mode === 'trp') {
    // ── OPERON trp: Atenuação em trpL (Ribossomo 70S + Grampo 2–3 vs. 3–4) ──
    const ribo = buildRibosomeSculptedGroup(THREE, matBank, { isEuk: false, detailLevel: 'basic' });
    ribo.scale.setScalar(0.58);
    ribo.position.set(trpHigh ? -1.45 : -3.15, -0.35, 0.15);
    group.add(ribo);

    // Fita de mRNA líder trpL dobrando fisicamente em grampo 2-3 (antiterminador) ou 3-4 (terminador)
    const mrnaPts = [
      new THREE.Vector3(-4.6, -0.58, 0.15),
      new THREE.Vector3(-3.0, -0.58, 0.15),
      new THREE.Vector3(-1.5, -0.58, 0.15)
    ];
    if (!trpHigh) {
      // Grampo 2–3 (antiterminador): arco alto verde em x ≈ 0.3, liberando região 4 + trpEDCBA
      mrnaPts.push(
        new THREE.Vector3(-0.2, -0.55, 0.15),
        new THREE.Vector3(0.05, 1.15, 0.25),
        new THREE.Vector3(0.55, 1.55, 0.28),
        new THREE.Vector3(1.05, 1.15, 0.25),
        new THREE.Vector3(1.3, -0.55, 0.15),
        new THREE.Vector3(3.4, -0.58, 0.15),
        new THREE.Vector3(4.8, -0.58, 0.15)
      );
    } else {
      // Grampo 3–4 (terminador GC + poli-U): arco vermelho compacto em x ≈ 1.8 derrubando a RNA Pol!
      mrnaPts.push(
        new THREE.Vector3(0.2, -0.58, 0.15),
        new THREE.Vector3(1.4, -0.55, 0.15),
        new THREE.Vector3(1.62, 1.25, 0.22),
        new THREE.Vector3(2.05, 1.72, 0.25),
        new THREE.Vector3(2.48, 1.25, 0.22),
        new THREE.Vector3(2.72, -0.55, 0.15),
        new THREE.Vector3(4.2, -0.82, 0.15)
      );
    }
    const stemMat = trpHigh ? matBank.hbVal6 : matBank.acMark;
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mrnaPts), 64, 0.105, 9, false), stemMat));

    // Pontes de H no grampo formado
    const hbGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.76, 6);
    hbGeo.rotateZ(Math.PI / 2);
    const stemX = trpHigh ? 2.05 : 0.55;
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(hbGeo, matBank.hbondSolid);
      b.position.set(stemX, 0.05 + k * 0.34, 0.24);
      group.add(b);
    }

    const rnaPol = buildRnaPolClawGroup(THREE, matBank, { isEuk: false, detailLevel: 'basic' });
    rnaPol.scale.setScalar(0.62);
    rnaPol.position.set(trpHigh ? 4.35 : 3.95, trpHigh ? 0.95 : -0.35, -0.1);
    group.add(rnaPol);
    group.userData.rnaPol = rnaPol;

    group.userData.annotations = [
      { id: 'trp-ribo', anchor: [ribo.position.x, 0.75, 0.2], label: trpHigh ? 'Ribossomo Avança (Trp ↑)' : 'Pausa em UGG-UGG (Trp ↓)', basicLabel: 'Ribossomo 70S', colorHex: pal.strandLead, priority: 1 },
      { id: 'trp-stem', anchor: [stemX, 1.75, 0.25], label: trpHigh ? 'Grampo 3–4 (Terminador)' : 'Grampo 2–3 (Antiterminador)', basicLabel: trpHigh ? 'Grampo de Parada' : 'Grampo Aberto', colorHex: trpHigh ? pal.danger : pal.success, priority: 1 }
    ];
    group.userData.legend = [
      { label: 'Ribossomo 70S', colorHex: pal.strandLead },
      { label: trpHigh ? 'Terminador 3–4' : 'Antiterminador 2–3', colorHex: trpHigh ? pal.danger : pal.success },
      { label: 'RNA Pol', colorHex: pal.accent }
    ];
    return group;
  }

  // ── OPERON lac: Looping de DNA por LacI + Curvatura ~90° por CAP-cAMP ──
  const n = 26;
  const topPts = [];
  const botPts = [];
  const pairsData = [];
  const seq = 'ATGGCCCTGTGGATGCGCCTCCTGCC';
  const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    let cx = (u - 0.5) * 10.6;
    let cy = 0;
    let cz = 0;
    // Curvatura ~90° no sítio CAP (esquerda) quando CAP-cAMP está ligado!
    if (capActive && i < 8) {
      const f = (8 - i) / 8;
      cy += f * f * 2.1;
      cx += f * 0.85;
    }
    // DNA Looping espacial (O1–O3) quando o tetrâmero LacI está ligado ao operador!
    if (repressorBound && i >= 7 && i <= 17) {
      const f = (i - 7) / 10;
      const arch = Math.sin(f * Math.PI);
      cy += arch * 1.95;
      cz += Math.sin(f * Math.PI * 2) * 0.45;
    }
    const ang = i * 0.62;
    const r = 0.48;
    const pA = new THREE.Vector3(cx, cy + Math.cos(ang) * r, cz + Math.sin(ang) * r);
    const pB = new THREE.Vector3(cx, cy + Math.cos(ang + 2.25) * r, cz + Math.sin(ang + 2.25) * r);
    topPts.push(pA);
    botPts.push(pB);
    const b1 = seq[i % seq.length];
    pairsData.push({ pA, pB, b1, b2: COMP[b1], isPam: i >= 10 && i <= 14 });
  }

  group.add(
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(topPts), 64, 0.095, 8, false), matBank.backbone),
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(botPts), 64, 0.095, 8, false), matBank.chains[1])
  );
  addDnaBasePairVisuals(THREE, group, pairsData, matBank, { detailLevel });

  // Dímero CAP-cAMP (curvando o DNA no sítio CAP quando glicose está baixa)
  if (capActive) {
    const capMesh = new THREE.Mesh(
      buildOrganicSurfaceGeometry(THREE, [{ dir: [-0.7, 0.5, 0], r: 0.75, sharp: 1.8 }, { dir: [0.7, -0.5, 0], r: 0.72, sharp: 1.8 }], isBasic ? 1 : 2),
      matBank.makeBioDomainMat(pal.basic, { roughness: 0.36, sheen: 0.48, vertexColors: true, allowClip: false })
    );
    capMesh.position.set(-3.45, 0.55, 0.25);
    capMesh.userData = { pickable: true, pickMeta: { kind: 'cap', label: 'CAP-cAMP (curva DNA ~90° e recruta RNA Pol)', title: 'Ativador CAP-cAMP', subtitle: 'Glicose baixa → cAMP alto', body: 'A ligação de CAP-cAMP dobra o DNA em ~90°, facilitando o recrutamento da RNA Polimerase ao promotor.' } };
    group.add(capMesh);
  }

  // Tetrâmero Repressor LacI (ligado formando laço O1-O3 ou solto com alolactose)
  const lacIGroup = new THREE.Group();
  const lacIMat = matBank.makeBioDomainMat(repressorBound ? pal.danger : pal.muted, { roughness: 0.36, sheen: 0.46, vertexColors: true, allowClip: false });
  const lacBody = new THREE.Mesh(
    buildOrganicSurfaceGeometry(THREE, [
      { dir: [-0.8, 0.7, 0], r: 0.68, sharp: 1.8 },
      { dir: [0.8, 0.7, 0], r: 0.68, sharp: 1.8 },
      { dir: [-0.7, -0.7, 0], r: 0.65, sharp: 1.8 },
      { dir: [0.7, -0.7, 0], r: 0.65, sharp: 1.8 }
    ], isBasic ? 1 : 2),
    lacIMat
  );
  lacBody.userData = {
    pickable: true,
    pickMeta: {
      kind: 'laci',
      label: repressorBound ? 'Repressor LacI (tetrâmero · bloqueia Operador O)' : 'LacI + Alolactose (alosteria · liberado do DNA)',
      title: 'Tetrâmero LacI',
      subtitle: repressorBound ? 'Sem lactose: looping O1–O3 ativo' : 'Com lactose: mudança conformacional alostérica',
      body: repressorBound
        ? 'O tetrâmero LacI liga-se simultaneamente aos operadores O1 e O3 formando um laço de DNA que bloqueia a RNA Polimerase.'
        : 'A alolactose liga-se a LacI reduzindo sua afinidade pelo operador e liberando a transcrição de lacZYA.'
    }
  };
  lacIGroup.add(lacBody);
  if (!repressorBound) {
    const allo = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), matBank.atpGlow);
    allo.position.set(0.62, 0.15, 0.55);
    lacIGroup.add(allo);
  }
  lacIGroup.position.set(repressorBound ? -0.15 : -0.15, repressorBound ? 0.25 : 2.35, repressorBound ? 0.15 : -0.35);
  group.add(lacIGroup);
  group.userData.lacIGroup = lacIGroup;

  // RNA Polimerase (bloqueada no promotor ou transcrevendo lacZYA!)
  const rnaPol = buildRnaPolClawGroup(THREE, matBank, { isEuk: false, detailLevel: 'basic' });
  rnaPol.scale.setScalar(0.68);
  rnaPol.position.set(repressorBound ? -1.85 : (levelPct >= 50 ? 2.45 : 1.15), 0.15, 0);
  group.add(rnaPol);
  group.userData.rnaPol = rnaPol;
  group.userData.isTranscribing = !repressorBound;

  // Fita nascente de mRNA lacZYA quando ativo
  if (!repressorBound) {
    const mrna = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(rnaPol.position.x - 0.3, 0.2, 0.2),
        new THREE.Vector3(rnaPol.position.x - 1.4, 1.35, 0.4),
        new THREE.Vector3(rnaPol.position.x - 2.6, 1.85, 0.25)
      ]), 24, 0.09, 8, false),
      matBank.rnaExon2
    );
    group.add(mrna);
  }

  group.userData.annotations = [
    { id: 'op-laci', anchor: lacIGroup, offset: [0, 1.05, 0], label: repressorBound ? 'LacI (Bloqueia O1–O3)' : 'LacI + Alolactose (Livre)', basicLabel: repressorBound ? 'Bloqueio LacI' : 'LacI Solto', colorHex: repressorBound ? pal.danger : pal.muted, priority: 1 },
    { id: 'op-pol', anchor: rnaPol, offset: [0, 1.15, 0], label: repressorBound ? 'RNA Pol (Bloqueada)' : `RNA Pol (${levelPct}% lacZYA)`, basicLabel: 'RNA Polimerase', colorHex: pal.accent, priority: 1 },
    ...(capActive ? [{ id: 'op-cap', anchor: [-3.45, 1.35, 0.25], label: 'CAP-cAMP (Curva ~90°)', colorHex: pal.basic, priority: 2 }] : [])
  ];
  group.userData.legend = [
    { label: 'CAP-cAMP', colorHex: pal.basic },
    { label: 'LacI', colorHex: repressorBound ? pal.danger : pal.muted },
    { label: 'RNA Pol', colorHex: pal.accent },
    { label: 'Operador O', colorHex: '#fbbf24' }
  ];
  return group;
}

export function updateOperon3dFrame(group, _dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  if (group.userData.isTranscribing && group.userData.rnaPol) {
    group.userData.rnaPol.position.y = 0.15 + Math.sin(t * 2.6) * 0.08;
  }
  if (group.userData.lacIGroup) {
    group.userData.lacIGroup.rotation.y = Math.sin(t * 1.4) * 0.12;
  }
}
