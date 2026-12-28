/**
 * assets/js/beta/three/scene_dna_helix_3d.js
 * Cena Three.js 3D editorial da Dupla-Hélice B-DNA e Forquilha de Replicação Semiconservativa
 * com LOD adaptativo (detailLevel: 'basic' | 'intermediate' | 'advanced'):
 * - B-DNA com sulco maior/menor (2,25 rad), placas Purina (58%) vs Pirimidina (42%), 2/3 pontes H e fosfatos PO₄⁻
 * - Helicase hexamérica (DnaB/CMG) em espiral, Topoisomerase/Girase dimérica em U
 * - DNA Polimerase III/ε em "mão direita" Cryo-EM + anel deslizante β-clamp/PCNA
 * - Fita Tardia com Primers RNA + clusters SSB/RPA no laço trombone 3D
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { addDnaBasePairVisuals, buildOrganicSurfaceGeometry } from './mol_primitives_3d.js';

const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

function addTube(THREE, group, pts, radius, mat, segs = 64) {
  if (pts.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(pts);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(16, segs), radius, 10, false), mat);
  group.add(m);
  return m;
}

export function buildReplication3dScene(THREE, opts = {}, matBank) {
  const {
    dna = 'TACAAACTGCTAGACTGTAA',
    wildDna = '',
    progress = 0,
    org = 'prok',
    trombone = true,
    mismatchCol = -1,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const seq = (String(dna || '').replace(/[^ATCG]/gi, '').toUpperCase() || 'TACAAACTGCTAGACTGTAA').slice(0, 36);
  const n = Math.max(8, seq.length);
  const forkIdx = Math.max(0, Math.min(n - 1, Math.floor(Number(progress) || 0)));
  const dx = 0.56;
  const xOrigin = -(n - 1) * dx * 0.5;
  const helixR = 0.96;
  const twistPerBp = (2 * Math.PI) / 10.5;
  const phaseGap = 2.25;

  const topPts = [];
  const botPts = [];
  const leadPts = [];
  const lagPts = [];
  const closedPairs = [];
  const synthPairs = [];
  const mutSphereGeo = new THREE.SphereGeometry(0.24, 12, 10);

  for (let i = 0; i < n; i++) {
    const x = xOrigin + i * dx;
    const isOpen = i < forkIdx;
    const openDepth = isOpen ? Math.min(1, (forkIdx - i) / 3.2) : 0;
    const ang = (i - forkIdx) * twistPerBp;

    let topP;
    let botP;
    if (openDepth > 0) {
      const spreadY = 1.08 + openDepth * 1.48;
      const zWobble = Math.sin(i * 0.45) * 0.24 * (1 - openDepth * 0.5);
      topP = new THREE.Vector3(x, spreadY, zWobble);
      botP = new THREE.Vector3(x, -spreadY, -zWobble);
    } else {
      topP = new THREE.Vector3(x, Math.cos(ang) * helixR, Math.sin(ang) * helixR);
      botP = new THREE.Vector3(x, Math.cos(ang + phaseGap) * helixR, Math.sin(ang + phaseGap) * helixR);
    }
    topPts.push(topP);
    botPts.push(botP);

    const b1 = seq[i] || 'A';
    const b2 = COMP[b1] || 'T';
    const isMut = (wildDna && wildDna[i] && wildDna[i] !== b1) || mismatchCol === i;

    if (!isOpen) {
      closedPairs.push({ pA: topP, pB: botP, b1, b2, isMut });
    } else {
      const leadP = botP.clone().add(new THREE.Vector3(0, 0.54, 0.16));
      leadPts.push(leadP);
      synthPairs.push({ pA: botP, pB: leadP, b1: b2, b2: b1, isMut });

      if (i < Math.max(0, forkIdx - 1)) {
        const lagP = topP.clone().add(new THREE.Vector3(0, -0.54, -0.16));
        lagPts.push(lagP);
        synthPairs.push({ pA: topP, pB: lagP, b1, b2, isMut });
      }
    }

    if (isMut) {
      const mid = new THREE.Vector3().addVectors(topP, botP).multiplyScalar(0.5);
      const mDot = new THREE.Mesh(mutSphereGeo, matBank.hbVal6);
      mDot.position.copy(mid);
      mDot.userData = {
        pickable: true,
        pickMeta: {
          kind: 'mismatch',
          label: `Mutação/Mismatch nt #${i + 1} (${b1})`,
          title: `Mismatch nt #${i + 1} (${b1})`,
          subtitle: 'Revisão 3\'→5\' exonuclease',
          body: 'Erro de pareamento detectado na forquilha; DNA Polimerase recua e corrige a base.'
        }
      };
      group.add(mDot);
    }
  }

  // Placas planares Purina/Pirimidina + 2/3 pontes H + fosfatos PO₄⁻
  addDnaBasePairVisuals(THREE, group, closedPairs, matBank, { detailLevel });
  if (synthPairs.length) {
    addDnaBasePairVisuals(THREE, group, synthPairs, matBank, { detailLevel: isBasic ? 'basic' : 'intermediate' });
  }

  // Esqueletos açúcar-fosfato parentais (5'→3' e 3'→5')
  addTube(THREE, group, topPts, 0.13, matBank.backbone, n * 3);
  addTube(THREE, group, botPts, 0.13, matBank.backbone, n * 3);

  // Fita Líder contínua + Fita Tardia (Okazaki + Primers RNA + SSB/RPA)
  if (leadPts.length >= 2) {
    addTube(THREE, group, leadPts, 0.115, matBank.chains[1], leadPts.length * 3);
  }
  if (lagPts.length >= 2) {
    const okLen = org === 'euk' ? 3 : 4;
    for (let s = 0; s < lagPts.length; s += okLen) {
      const slice = lagPts.slice(s, Math.min(lagPts.length, s + okLen));
      if (slice.length >= 2) {
        // Primeiro trecho = Primer RNA (amarelo dourado)
        if (!isBasic && slice.length >= 2) {
          addTube(THREE, group, slice.slice(0, 2), 0.135, matBank.disulfide, 10);
        }
        addTube(THREE, group, slice, 0.11, matBank.chains[2], 18);
      }
    }
    if (trombone && lagPts.length >= 3) {
      const anchor = lagPts[lagPts.length - 1];
      const loopPts = [
        anchor.clone(),
        anchor.clone().add(new THREE.Vector3(0.45, 0.95, 0.85)),
        anchor.clone().add(new THREE.Vector3(-0.75, 1.35, 1.05)),
        anchor.clone().add(new THREE.Vector3(-1.35, 0.45, 0.45)),
        lagPts[Math.max(0, lagPts.length - 3)].clone()
      ];
      addTube(THREE, group, loopPts, 0.085, matBank.chains[2], 28);
      // Clusters SSB / RPA revestindo o ssDNA no laço trombone
      if (!isBasic) {
        const ssbGeo = new THREE.SphereGeometry(0.20, 12, 10);
        for (let k = 1; k <= 3; k++) {
          const ssb = new THREE.Mesh(ssbGeo, matBank.polar);
          ssb.position.copy(loopPts[k]);
          ssb.userData = {
            pickable: true,
            pickMeta: {
              kind: 'ssb',
              label: org === 'euk' ? 'Proteína RPA (estabiliza ssDNA)' : 'Tetrâmero SSB (impede reanelamento)',
              title: org === 'euk' ? 'RPA (Replication Protein A)' : 'SSB (Single-Strand Binding)',
              subtitle: 'Proteção de fita simples',
              body: 'Mantém o molde da fita tardia aberto e impede a formação de grampos secundários.'
            }
          };
          group.add(ssb);
        }
      }
    }
  }

  // Helicase Hexamérica em espiral "lock-washer" (DnaB / CMG)
  const forkX = xOrigin + forkIdx * dx;
  const helicaseGroup = new THREE.Group();
  helicaseGroup.position.set(forkX, 0, 0);
  const subGeo = THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.18, 0.24, 6, 10) : new THREE.SphereGeometry(0.24, 12, 10);
  for (let s = 0; s < 6; s++) {
    const a = (s * Math.PI) / 3;
    const sub = new THREE.Mesh(subGeo, s % 2 === 0 ? matBank.hbVal6 : matBank.chains[2]);
    sub.position.set((s - 2.5) * 0.06, Math.cos(a) * 0.84, Math.sin(a) * 0.84);
    sub.rotation.x = a;
    sub.userData = {
      pickable: true,
      pickMeta: {
        kind: 'helicase',
        label: org === 'euk' ? 'Helicase CMG (desenrola B-DNA · ATP)' : 'Helicase DnaB (hexâmero · ATP)',
        title: org === 'euk' ? 'Helicase CMG' : 'Helicase DnaB',
        subtitle: 'Rompe pontes de H com hidrólise de ATP',
        body: 'Anel hexamérico em espiral que desliza pela forquilha separando as duas fitas parentais.'
      }
    };
    helicaseGroup.add(sub);
  }
  group.add(helicaseGroup);

  // Topoisomerase / DNA Girase em arco dimérico "U"
  const topoGroup = new THREE.Group();
  const topoX = Math.min(xOrigin + (n - 1) * dx, forkX + 2.35);
  topoGroup.position.set(topoX, 0, 0);
  const topoArch = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.14, 10, 28, Math.PI * 1.45), matBank.disulfide);
  topoArch.rotation.y = Math.PI / 2;
  topoArch.userData = {
    pickable: true,
    pickMeta: {
      kind: 'topo',
      label: org === 'euk' ? 'Topoisomerase I/IIα (alivia +ΔLk)' : 'DNA Girase (Topo II · ATP)',
      title: org === 'euk' ? 'Topoisomerase I / IIα' : 'DNA Girase',
      subtitle: 'Alívio de superenrolamento positivo',
      body: 'Cliva e religa o DNA adiante da forquilha evitando nós topológicos.'
    }
  };
  topoGroup.add(topoArch);
  group.add(topoGroup);

  // DNA Polimerase III / ε em "mão direita" Cryo-EM + β-clamp / PCNA na fita líder
  const polAnchor = leadPts.length >= 1 ? leadPts[leadPts.length - 1] : new THREE.Vector3(forkX - 1.1, -1.2, 0.2);
  if (leadPts.length >= 1) {
    const polGeo = buildOrganicSurfaceGeometry(THREE, [
      { dir: [0.9, 0.5, 0.2], r: 0.72, sharp: 1.8 },   // Dedos
      { dir: [-0.8, 0.4, -0.3], r: 0.68, sharp: 1.9 }, // Polegar
      { dir: [0, -0.9, 0.1], r: 0.65, sharp: 1.7 }     // Palma
    ], 3);
    const polLead = new THREE.Mesh(polGeo, matBank.makeEnzymeShell(pal.strandLead, { rimHex: pal.iridescentEnd, opacity: 0.26, vertexColors: true }));
    polLead.position.copy(polAnchor);
    polLead.renderOrder = 2;
    polLead.userData = {
      pickable: true,
      pickMeta: {
        kind: 'pol_lead',
        label: org === 'euk' ? 'DNA Polimerase ε + PCNA (Líder 5\'→3\')' : 'DNA Polimerase III + β-clamp (Líder 5\'→3\')',
        title: org === 'euk' ? 'DNA Polimerase ε' : 'DNA Polimerase III',
        subtitle: 'Síntese contínua 5\'→3\' com revisão 3\'→5\'',
        body: 'Arquitetura em mão direita (Palma, Dedos e Polegar) ancorada pelo anel deslizante para alta processividade.'
      }
    };
    group.add(polLead);

    if (!isBasic) {
      const clampRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.09, 10, 24), matBank.disulfide);
      clampRing.position.copy(polAnchor).add(new THREE.Vector3(-0.62, 0, 0));
      clampRing.rotation.y = Math.PI / 2;
      group.add(clampRing);
    }
  }

  group.userData.helicaseGroup = helicaseGroup;
  group.userData.topoGroup = topoGroup;
  group.userData.annotations = [
    { id: 'dna-hel', anchor: [forkX, 1.15, 0], label: org === 'euk' ? 'Helicase CMG' : 'Helicase DnaB', basicLabel: 'Helicase (Abre DNA)', colorHex: pal.danger, priority: 1, cameraFocus: { target: [forkX, 0, 0], radius: 6.2 } },
    { id: 'dna-pol', anchor: polAnchor.clone(), label: org === 'euk' ? 'Pol ε + PCNA' : 'Pol III + β-clamp', basicLabel: 'DNA Polimerase', colorHex: pal.strandLead, priority: 1, cameraFocus: { target: polAnchor.clone(), radius: 5.5 } },
    { id: 'dna-topo', anchor: [topoX, 1.35, 0], label: org === 'euk' ? 'Topoisomerase' : 'DNA Girase', colorHex: '#eab308', priority: 2, cameraFocus: { target: [topoX, 0, 0], radius: 6.0 } },
    { id: 'dna-bp', anchor: [Math.min(xOrigin + (n - 2) * dx, forkX + 1.2), -1.1, 0.3], label: 'Purina (58%) · Pirimidina (42%)', colorHex: pal.accent, priority: 3 }
  ];
  group.userData.legend = [
    { label: 'A', colorHex: pal.basic },
    { label: 'T', colorHex: pal.apolar },
    { label: 'C', colorHex: pal.success },
    { label: 'G', colorHex: pal.acid },
    { label: 'Primer RNA', colorHex: '#eab308', minLevel: 'advanced' }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 14 },
    { label: 'Forquilha', target: [forkX, 0, 0], radius: 6.2 },
    { label: 'Polimerase', target: polAnchor.clone(), radius: 5.5 },
    { label: 'Topoisomerase', target: [topoX, 0, 0], radius: 6.0, advancedOnly: true }
  ];

  return group;
}

export function updateReplication3dFrame(group, dt) {
  if (!group) return;
  if (group.userData.helicaseGroup) group.userData.helicaseGroup.rotation.x += dt * 1.45;
  if (group.userData.topoGroup) group.userData.topoGroup.rotation.x -= dt * 0.85;
}
