/**
 * assets/js/beta/three/scene_dna_helix_3d.js
 * Cena Three.js 3D real da Dupla-Hélice B-DNA e Forquilha de Replicação Semiconservativa:
 * - Esqueleto açúcar-fosfato helicoidal 5'→3' / 3'→5' com sulco maior/menor (~10.5 pb/volta)
 * - Abertura em Y guiada por `progress`: Helicase hexamérica (DnaB/CMG), Topoisomerase/Girase,
 *   Fita Líder contínua, Fita Tardia (Okazaki + primers RNA + SSB/RPA + laço trombone 3D)
 * - Destaque de mutações/mismatch e rotação animada 60 fps da helicase/topoisomerase
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';

const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

function baseColorHex(base, pal) {
  const b = String(base || 'A').toUpperCase();
  if (b === 'A') return pal.basic;
  if (b === 'T') return pal.apolar;
  if (b === 'C') return pal.success;
  if (b === 'G') return pal.acid;
  return pal.accent;
}

function addTube(THREE, group, pts, radius, mat, segs = 64) {
  if (pts.length < 2) return;
  const curve = new THREE.CatmullRomCurve3(pts);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(16, segs), radius, 9, false), mat));
}

export function buildReplication3dScene(THREE, opts = {}, matBank) {
  const {
    dna = 'TACAAACTGCTAGACTGTAA',
    wildDna = '',
    progress = 0,
    org = 'prok',
    trombone = true,
    mismatchCol = -1
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const seq = (String(dna || '').replace(/[^ATCG]/gi, '').toUpperCase() || 'TACAAACTGCTAGACTGTAA').slice(0, 36);
  const n = Math.max(8, seq.length);
  const forkIdx = Math.max(0, Math.min(n - 1, Math.floor(Number(progress) || 0)));
  const dx = 0.56;
  const xOrigin = -(n - 1) * dx * 0.5;
  const helixR = 0.92;
  const twistPerBp = (2 * Math.PI) / 10.5;

  const topPts = [];
  const botPts = [];
  const leadPts = [];
  const lagPts = [];
  const baseCylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
  const mutSphereGeo = new THREE.SphereGeometry(0.24, 12, 10);
  const mtx = new THREE.Matrix4();

  // Materiais por base (reusados na cena e limpos pelo disposeObject3dTree)
  const baseMats = {
    A: new THREE.MeshStandardMaterial({ color: new THREE.Color(baseColorHex('A', pal)), roughness: 0.32, metalness: 0.18 }),
    T: new THREE.MeshStandardMaterial({ color: new THREE.Color(baseColorHex('T', pal)), roughness: 0.32, metalness: 0.18 }),
    C: new THREE.MeshStandardMaterial({ color: new THREE.Color(baseColorHex('C', pal)), roughness: 0.32, metalness: 0.18 }),
    G: new THREE.MeshStandardMaterial({ color: new THREE.Color(baseColorHex('G', pal)), roughness: 0.32, metalness: 0.18 })
  };

  for (let i = 0; i < n; i++) {
    const x = xOrigin + i * dx;
    const isOpen = i < forkIdx;
    const openDepth = isOpen ? Math.min(1, (forkIdx - i) / 3.2) : 0;
    const ang = (i - forkIdx) * twistPerBp;
    // Sulco maior/menor assimétrico (deslocamento de fase ~2.2 rad em vez de π)
    const phaseGap = 2.25;

    let topP;
    let botP;
    if (openDepth > 0) {
      const spreadY = 1.05 + openDepth * 1.45;
      const zWobble = Math.sin(i * 0.45) * 0.28 * (1 - openDepth * 0.5);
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
    const mid = new THREE.Vector3().addVectors(topP, botP).multiplyScalar(0.5);
    const isMut = (wildDna && wildDna[i] && wildDna[i] !== b1) || mismatchCol === i;

    if (!isOpen) {
      // Degrau de par de bases na dupla-hélice fechada (A=T / C≡G)
      const seg1 = new THREE.Mesh(baseCylGeo, isMut ? matBank.hbVal6 : baseMats[b1]);
      placeCylinderMatrix(THREE, mtx, topP, mid, 0.085);
      seg1.applyMatrix4(mtx);
      group.add(seg1);

      const seg2 = new THREE.Mesh(baseCylGeo, isMut ? matBank.hbVal6 : baseMats[b2]);
      placeCylinderMatrix(THREE, mtx, botP, mid, 0.085);
      seg2.applyMatrix4(mtx);
      group.add(seg2);
    } else {
      // Síntese semiconservativa: Fita Líder contínua no molde inferior + Okazaki no superior
      const leadP = botP.clone().add(new THREE.Vector3(0, 0.52, 0.16));
      leadPts.push(leadP);
      const rungLead = new THREE.Mesh(baseCylGeo, baseMats[b2]);
      placeCylinderMatrix(THREE, mtx, botP, leadP, 0.065);
      rungLead.applyMatrix4(mtx);
      group.add(rungLead);

      if (i < Math.max(0, forkIdx - 1)) {
        const lagP = topP.clone().add(new THREE.Vector3(0, -0.52, -0.16));
        lagPts.push(lagP);
        const rungLag = new THREE.Mesh(baseCylGeo, baseMats[b1]);
        placeCylinderMatrix(THREE, mtx, topP, lagP, 0.065);
        rungLag.applyMatrix4(mtx);
        group.add(rungLag);
      }
    }

    if (isMut) {
      const mDot = new THREE.Mesh(mutSphereGeo, matBank.hbVal6);
      mDot.position.copy(mid);
      mDot.userData = { pickable: true, pickMeta: { kind: 'mismatch', label: `Mutação/Mismatch nt #${i + 1} (${b1})` } };
      group.add(mDot);
    }
  }

  // Esqueletos açúcar-fosfato parentais (5'→3' e 3'→5')
  addTube(THREE, group, topPts, 0.13, matBank.backbone, n * 3);
  addTube(THREE, group, botPts, 0.13, matBank.backbone, n * 3);

  // Fita Líder (contínua) e Fita Tardia (fragmentos de Okazaki)
  if (leadPts.length >= 2) {
    addTube(THREE, group, leadPts, 0.11, matBank.chains[1], leadPts.length * 3);
  }
  if (lagPts.length >= 2) {
    const okLen = org === 'euk' ? 3 : 4;
    for (let s = 0; s < lagPts.length; s += okLen) {
      const slice = lagPts.slice(s, Math.min(lagPts.length, s + okLen));
      if (slice.length >= 2) {
        addTube(THREE, group, slice, 0.11, matBank.chains[2], 18);
      }
    }
    // Laço trombone 3D na fita tardia quando ativado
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
    }
  }

  // Anel Hexamérico da Helicase (DnaB / CMG) na junção da forquilha
  const forkX = xOrigin + forkIdx * dx;
  const helicaseGroup = new THREE.Group();
  helicaseGroup.position.set(forkX, 0, 0);
  const helRing = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.16, 12, 28), matBank.hbVal6);
  helRing.rotation.y = Math.PI / 2;
  helRing.userData = {
    pickable: true,
    pickMeta: { kind: 'helicase', label: org === 'euk' ? 'Helicase CMG (desenrola B-DNA)' : 'Helicase DnaB (hexâmero)' }
  };
  helicaseGroup.add(helRing);
  const subGeo = new THREE.SphereGeometry(0.22, 12, 10);
  for (let s = 0; s < 6; s++) {
    const a = (s * Math.PI) / 3;
    const sub = new THREE.Mesh(subGeo, matBank.chains[2]);
    sub.position.set(0, Math.cos(a) * 0.82, Math.sin(a) * 0.82);
    helicaseGroup.add(sub);
  }
  group.add(helicaseGroup);

  // Topoisomerase / DNA Girase adiante da forquilha aliviando superenrolamento
  const topoGroup = new THREE.Group();
  const topoX = Math.min(xOrigin + (n - 1) * dx, forkX + 2.3);
  topoGroup.position.set(topoX, 0, 0);
  const topoRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.12, 10, 28), matBank.disulfide);
  topoRing.rotation.y = Math.PI / 2;
  topoRing.userData = {
    pickable: true,
    pickMeta: { kind: 'topo', label: org === 'euk' ? 'Topoisomerase I/IIα (alivia +ΔLk)' : 'DNA Girase (Topo II · ATP)' }
  };
  topoGroup.add(topoRing);
  group.add(topoGroup);

  // Polimerase na fita líder + SSB/RPA no ssDNA
  if (leadPts.length >= 1) {
    const polLead = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), matBank.chains[1]);
    polLead.position.copy(leadPts[leadPts.length - 1]);
    polLead.userData = {
      pickable: true,
      pickMeta: { kind: 'pol_lead', label: org === 'euk' ? 'DNA Polimerase ε (Líder 5\'→3\')' : 'DNA Polimerase III (Líder 5\'→3\')' }
    };
    group.add(polLead);
  }

  group.userData.helicaseGroup = helicaseGroup;
  group.userData.topoGroup = topoGroup;
  return group;
}

export function updateReplication3dFrame(group, dt) {
  if (!group) return;
  if (group.userData.helicaseGroup) group.userData.helicaseGroup.rotation.x += dt * 1.45;
  if (group.userData.topoGroup) group.userData.topoGroup.rotation.x -= dt * 0.85;
}
