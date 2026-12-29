/**
 * assets/js/beta/three/scene_pathology_3d.js
 * Expansão E2: Atlas Cap. 5 — Patologia Molecular 3D (Anemia Falciforme, Fibrose Cística CFTR, β-Talassemia):
 * - sickle: HbA solúvel vs. fibras desoxi-HbS (Val6) + Eritrócito 3D bicôncavo -> foice
 * - cftr: Bicamada fosfolipídica 3D + canal CFTR (TMD1/2 + NBD1/2 + íons Cl⁻ + Corte) vs. ΔF508 retido no RE + Ubiquitinas
 * - thalassemia: Ribossomo 80S + cadeia β-globina íntegra (Trp16) vs. parada prematura UAG (eRF1 + EJC/NMD)
 */

import { buildOrganicSurfaceGeometry, buildLipidBilayerInstanced, buildPorphyrinHemeGroup } from './mol_primitives_3d.js';
import { buildRibosomeSculptedGroup } from './mol_choreo_3d.js';

export function getPathology3dTopologyKey(opts = {}) {
  return `${opts.diseaseKey || 'sickle'}|${opts.isMut ? 1 : 0}|${opts.deoxy ? 1 : 0}|${opts.detailLevel || 'intermediate'}`;
}

function buildErythrocyteMesh(THREE, matBank, { isSickle = false, detailLevel = 'intermediate' } = {}) {
  const det = detailLevel === 'basic' ? 2 : 3;
  const mat = matBank.makeBioDomainMat(matBank.palette.danger, { roughness: 0.36, sheen: 0.45, vertexColors: true, allowClip: false });
  if (isSickle) {
    // Foice rígida em crescente curvo
    const pts = [
      new THREE.Vector3(-1.35, 1.05, 0),
      new THREE.Vector3(-0.75, -0.35, 0.12),
      new THREE.Vector3(0.45, -0.82, 0.08),
      new THREE.Vector3(1.42, -0.18, -0.05)
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.34, 12, false), matBank.makeBioDomainMat(matBank.palette.danger, { roughness: 0.38, sheen: 0.40, vertexColors: false, allowClip: false }));
    mesh.userData = { pickable: true, pickMeta: { kind: 'rbc', label: 'Eritrócito Falciforme (vaso-oclusão)', title: 'Hemácia em Foice', subtitle: 'Polimerização interna de desoxi-HbS', body: 'Fibras rígidas de desoxi-HbS deformam a membrana do eritrócito reduzindo sua plasticidade nos capilares.' } };
    return mesh;
  }
  // Disco bicôncavo esculpido
  const geo = buildOrganicSurfaceGeometry(THREE, [
    { dir: [1, 0, 0], r: 1.55, sharp: 1.4 },
    { dir: [-1, 0, 0], r: 1.55, sharp: 1.4 },
    { dir: [0, 0, 1], r: 1.55, sharp: 1.4 },
    { dir: [0, 0, -1], r: 1.55, sharp: 1.4 },
    { dir: [0, 1, 0], r: 0.32, sharp: 2.8 },
    { dir: [0, -1, 0], r: 0.32, sharp: 2.8 }
  ], det);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(1.1, 0.46, 1.1);
  mesh.rotation.x = 0.52;
  mesh.userData = { pickable: true, pickMeta: { kind: 'rbc', label: 'Eritrócito Bicôncavo Flexível (Normal)', title: 'Hemácia Normal', subtitle: 'Disco bicôncavo deformável', body: 'Hemoglobina solúvel permite ao eritrócito dobrar-se e atravessar capilares estreitos sem obstrução.' } };
  return mesh;
}

export function buildPathology3dScene(THREE, opts = {}, matBank) {
  const {
    diseaseKey = 'sickle',
    isMut = false,
    deoxy = true,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';

  if (diseaseKey === 'cftr') {
    // ── FIBROSE CÍSTICA: Canal CFTR na Bicamada Fosfolipídica ──
    const bilayer = buildLipidBilayerInstanced(THREE, matBank, {
      width: 7.6,
      depth: 4.2,
      holeRadius: isMut ? 0.1 : 1.15,
      yCenter: 0,
      detailLevel
    });
    group.add(bilayer);

    const tmdMat = matBank.makeBioDomainMat(isMut ? pal.danger : pal.accent, { roughness: 0.38, sheen: 0.48, vertexColors: true, allowClip: true });
    const nbdMat = matBank.makeBioDomainMat(pal.strandLead, { roughness: 0.40, sheen: 0.45, vertexColors: true, allowClip: true });

    const channel = new THREE.Group();
    if (!isMut) {
      // Canal CFTR dobrado na membrana plasmática (TMD1 + TMD2 + NBD1 + NBD2)
      const tmd1 = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
        { dir: [-0.6, 0.7, 0], r: 0.85, sharp: 1.8 },
        { dir: [-0.5, -0.7, 0], r: 0.85, sharp: 1.8 }
      ], isBasic ? 1 : 2), tmdMat);
      tmd1.position.set(-0.62, 0.05, 0);
      tmd1.scale.set(0.65, 1.35, 0.85);
      const tmd2 = tmd1.clone();
      tmd2.position.set(0.62, 0.05, 0);
      const nbd1 = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [{ dir: [-0.5, -0.8, 0.2], r: 0.68, sharp: 1.8 }], 2), nbdMat);
      nbd1.position.set(-0.65, -1.65, 0.1);
      const nbd2 = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [{ dir: [0.5, -0.8, -0.2], r: 0.68, sharp: 1.8 }], 2), nbdMat);
      nbd2.position.set(0.65, -1.65, -0.1);
      [tmd1, tmd2, nbd1, nbd2].forEach((m) => {
        m.userData = { pickable: true, pickMeta: { kind: 'cftr', label: 'Canal CFTR (WT · Phe508 íntegro)', title: 'Canal CFTR Funcional', subtitle: 'Transporte de íons Cl⁻ dependente de ATP', body: 'Os domínios TMD1/TMD2 formam o poro de cloreto na membrana apical regulado pelos domínios NBD1/NBD2.' } };
      });
      channel.add(tmd1, tmd2, nbd1, nbd2);

      // Íons Cl⁻ atravessando o poro (animados em updatePathology3dFrame!)
      const clIons = [];
      const clGeo = new THREE.SphereGeometry(0.18, 12, 10);
      for (let k = 0; k < 4; k++) {
        const ion = new THREE.Mesh(clGeo, matBank.acMark);
        ion.position.set(0, -1.8 + k * 1.25, 0);
        ion.userData = { pickable: true, pickMeta: { kind: 'cl', label: 'Íon Cloreto (Cl⁻ · hidratação do muco)', title: 'Íon Cl⁻', subtitle: 'Fluxo transmembrana ativo', body: 'A saída de Cl⁻ mantém a camada líquida periciliar hidratada nos brônquios.' } };
        channel.add(ion);
        clIons.push(ion);
      }
      group.userData.clIons = clIons;
      group.userData.supportsCutaway = true;
      group.userData.cutawayOffset = 0.25;
    } else {
      // Variante ΔF508: canal mal dobrado retido abaixo da membrana (RE) com cadeia de Ubiquitinas!
      const misfold = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
        { dir: [0.8, 0.4, 0.3], r: 0.95, sharp: 1.7 },
        { dir: [-0.7, -0.5, -0.4], r: 0.88, sharp: 1.8 },
        { dir: [0.2, -0.8, 0.5], r: 0.78, sharp: 1.9 }
      ], 2), tmdMat);
      misfold.position.set(0, -2.05, 0);
      misfold.userData = { pickable: true, pickMeta: { kind: 'cftr_mut', label: 'CFTR ΔF508 (mal dobrado · retido no RE)', title: 'CFTR ΔF508 (Fibrose Cística)', subtitle: 'Deleção in-frame de Phe508 no NBD1', body: 'A perda de Phe508 impede o dobramento correto; o canal é marcado com ubiquitinas e degradado via ERAD antes de chegar à membrana.' } };
      channel.add(misfold);

      // Cadeia de poli-ubiquitina dourada sinalizando degradação no proteassomo (ERAD)
      const ubGeo = new THREE.SphereGeometry(0.22, 12, 10);
      for (let u = 0; u < 4; u++) {
        const ub = new THREE.Mesh(ubGeo, matBank.disulfide);
        ub.position.set(0.85 + u * 0.36, -1.65 + Math.sin(u * 1.2) * 0.24, 0.35);
        channel.add(ub);
      }
    }
    group.add(channel);
    group.userData.annotations = isMut
      ? [
        { id: 'cf-mem', anchor: [-2.4, 0.85, 0], label: 'Membrana sem CFTR', basicLabel: 'Membrana Bloqueada', colorHex: pal.polar, priority: 1 },
        { id: 'cf-mut', anchor: [0, -2.05, 0.3], label: 'CFTR ΔF508 + Ubiquitina (RE)', basicLabel: 'Proteína Retida', colorHex: pal.danger, priority: 1 }
      ]
      : [
        { id: 'cf-poro', anchor: [0, 1.45, 0.2], label: 'Fluxo Cl⁻ (CFTR Ativo)', basicLabel: 'Íons Cl⁻ Saindo', colorHex: pal.success, priority: 1 },
        { id: 'cf-mem', anchor: [-2.4, 0.85, 0], label: 'Bicamada Lipídica', basicLabel: 'Membrana Celular', colorHex: pal.polar, priority: 1 },
        { id: 'cf-nbd', anchor: [0.85, -1.65, 0.2], label: 'Domínios NBD1/NBD2 (ATP)', colorHex: pal.strandLead, priority: 2 }
      ];
    group.userData.legend = [
      { label: 'Bicamada', colorHex: pal.polar },
      { label: isMut ? 'CFTR ΔF508' : 'CFTR WT', colorHex: isMut ? pal.danger : pal.accent },
      { label: isMut ? 'Ubiquitina' : 'Íons Cl⁻', colorHex: isMut ? '#eab308' : pal.success }
    ];
    return group;
  }

  if (diseaseKey === 'thalassemia') {
    // ── β-TALASSEMIA: Ribossomo 80S + Parada Prematura UAG (Trp16*) ──
    const ribo = buildRibosomeSculptedGroup(THREE, matBank, { isEuk: true, detailLevel });
    ribo.scale.setScalar(0.82);
    group.add(ribo);
    const mrna = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-4.2, -0.38, 0.14), new THREE.Vector3(0, -0.38, 0.14), new THREE.Vector3(4.2, -0.38, 0.14)]), 28, 0.085, 8, false),
      matBank.chains[2]
    );
    group.add(mrna);
    if (isMut) {
      // Fator de liberação eRF1 + complexo EJC a jusante acionando NMD
      const erf = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.25, 10), matBank.hbVal6);
      erf.position.set(1.15, 0.35, 0.18);
      const ejc = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 10, 20), matBank.disulfide);
      ejc.position.set(2.85, -0.38, 0.14);
      ejc.rotation.y = Math.PI / 2;
      group.add(erf, ejc);
    } else {
      // Cadeia β-globina nascente longa emergindo do túnel
      const pepPts = Array.from({ length: 10 }, (_, i) => new THREE.Vector3(0.1 + Math.cos(i * 0.8) * 0.22, 1.1 + i * 0.24, Math.sin(i * 0.8) * 0.22));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pepPts), 24, 0.12, 8, false), matBank.chains[0]));
    }
    group.userData.annotations = isMut
      ? [
        { id: 'th-stop', anchor: [1.15, 0.95, 0.2], label: 'PTC UAG (Trp16* · eRF1)', basicLabel: 'Parada Prematura', colorHex: pal.danger, priority: 1 },
        { id: 'th-ejc', anchor: [2.85, -0.1, 0.2], label: 'EJC → Via NMD', basicLabel: 'Degradação RNAm', colorHex: '#eab308', priority: 1 }
      ]
      : [
        { id: 'th-wt', anchor: [0.2, 2.75, 0.2], label: 'β-Globina Íntegra (146 aa)', basicLabel: 'Proteína Completa', colorHex: pal.accent, priority: 1 }
      ];
    group.userData.legend = [
      { label: 'Ribossomo 80S', colorHex: pal.accent },
      { label: 'RNAm HBB', colorHex: pal.strandLag },
      { label: isMut ? 'eRF1 / EJC' : 'β-Globina', colorHex: isMut ? pal.danger : pal.strandLead }
    ];
    return group;
  }

  // ── ANEMIA FALCIFORME (sickle): Tetrâmeros HbA/HbS + Eritrócito 3D ──
  const isPolymer = isMut && deoxy;
  const tetGroup = new THREE.Group();
  tetGroup.position.set(-2.35, 0, 0);
  const tetOffsets = isPolymer ? [-1.35, 0, 1.35] : [-0.95, 1.05];
  tetOffsets.forEach((ox, idx) => {
    const tet = new THREE.Group();
    tet.position.set(ox, isPolymer ? 0 : (idx === 0 ? 0.35 : -0.35), isPolymer ? 0 : (idx === 0 ? 0.35 : -0.35));
    const subPos = [[-0.42, 0.36, 0.25], [0.42, -0.36, 0.25], [0.42, 0.36, -0.25], [-0.42, -0.36, -0.25]];
    subPos.forEach((sp, si) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 14, 12),
        si >= 2 ? (isMut ? matBank.hbVal6 : matBank.chains[1]) : matBank.chains[0]
      );
      m.position.set(sp[0], sp[1], sp[2]);
      tet.add(m);
    });
    if (!isBasic) {
      const heme = buildPorphyrinHemeGroup(THREE, matBank, { boundO2: !deoxy, detailLevel: 'basic' });
      heme.scale.setScalar(0.55);
      heme.position.set(0, 0, 0.52);
      tet.add(heme);
    }
    tetGroup.add(tet);
  });
  group.add(tetGroup);

  const rbc = buildErythrocyteMesh(THREE, matBank, { isSickle: isPolymer, detailLevel });
  rbc.position.set(2.55, 0, 0);
  group.add(rbc);
  group.userData.rbc = rbc;

  group.userData.annotations = [
    { id: 'sk-hb', anchor: [-2.35, 1.25, 0.2], label: isPolymer ? 'Fibras Desoxi-HbS (Val6)' : (isMut ? 'HbS Oxi (Estado R Solúvel)' : 'Tetrâmeros HbA (Glu6)'), basicLabel: isPolymer ? 'Fibras HbS' : 'Hemoglobina Livre', colorHex: isPolymer ? pal.danger : pal.accent, priority: 1 },
    { id: 'sk-rbc', anchor: [2.55, 1.15, 0.2], label: isPolymer ? 'Hemácia em Foice' : 'Hemácia Bicôncava', colorHex: pal.danger, priority: 1 }
  ];
  group.userData.legend = [
    { label: 'Cadeias α', colorHex: pal.accent },
    { label: isMut ? 'β-Val6 (HbS)' : 'β-Glu6 (HbA)', colorHex: isMut ? pal.danger : pal.strandLead },
    { label: 'Eritrócito', colorHex: pal.danger }
  ];
  return group;
}

export function updatePathology3dFrame(group, dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  if (group.userData.rbc) group.userData.rbc.rotation.y += dt * 0.35;
  if (group.userData.clIons) {
    group.userData.clIons.forEach((ion, idx) => {
      const u = ((t * 0.45 + idx * 0.25) % 1);
      ion.position.y = -1.9 + u * 3.8;
    });
  }
}
