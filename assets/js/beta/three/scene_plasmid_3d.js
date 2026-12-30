/**
 * assets/js/beta/three/scene_plasmid_3d.js
 * Expansão E7: Plasmídeo Superenrolado (dsDNA cccDNA plectonêmico vs. Nicked vs. Linear)
 * & Montagem Golden Gate (MoClo Type IIS proporcional em pb, overhangs 4 nt reais, corte interno BsaI).
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { getMolGeomPool } from './mol_geom_pool_3d.js';
import { buildOrganicSurfaceGeometry } from './mol_primitives_3d.js';

function normalizeTopology(raw = 'supercoiled') {
  const s = String(raw || 'supercoiled').toLowerCase();
  if (s === 'circular' || s === 'ccc' || s === 'supercoiled') return 'supercoiled';
  if (s === 'nicked' || s === 'relaxed' || s === 'oc') return 'nicked';
  return 'linear';
}

export function getPlasmid3dTopologyKey(opts = {}) {
  const partsLen = Array.isArray(opts.parts) ? opts.parts.length : 4;
  const topo = normalizeTopology(opts.topology);
  return `${opts.mode || 'goldengate'}|${topo}|${opts.valid !== false ? 1 : 0}|${partsLen}|${opts.detailLevel || 'intermediate'}`;
}

export function updatePlasmid3dState(_group, _opts = {}) {
  // Mudanças estruturais usam topologyKey
}

export function buildPlasmid3dScene(THREE, opts = {}, matBank) {
  const {
    mode = 'goldengate',
    topology: rawTopo = 'supercoiled',
    valid = true,
    enzyme = 'BsaI',
    parts = [
      { label: 'Promotor', role: 'promoter', overhang3: 'TACT', sequence: 'GGAGTTGACGGCTAGCTCAGTCCTAGGTACAGTGCTAGCTACT' },
      { label: 'RBS', role: 'rbs', overhang3: 'AATG', sequence: 'TACTAAAGAGGAGAAATACTAGAATG' },
      { label: 'CDS', role: 'cds', overhang3: 'GCTT', sequence: 'AATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGGGTGGTGGCTT' },
      { label: 'Terminador', role: 'terminator', overhang3: 'GGAG', sequence: 'GCTTCCAGGCATCAAATAAAACGAAAGGCTCAGTCGAAAGCGCT' }
    ],
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const root = new THREE.Group();
  const makeAnchor = (x, y, z) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    root.add(o);
    return o;
  };

  if (mode === 'topology') {
    // ── TOPOLOGIA DE PLASMÍDEO dsDNA (frame Bishop N/B sem colapso 360° + degraus instanciados) ──
    const topology = normalizeTopology(rawTopo);
    const segs = 128;
    const centerPts = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = u * Math.PI * 2;
      let cx; let cy; let cz;
      if (topology === 'linear') {
        cx = (u - 0.5) * 8.6;
        cy = Math.sin(u * Math.PI * 3) * 0.55;
        cz = Math.cos(u * Math.PI * 3) * 0.40;
      } else if (topology === 'nicked') {
        cx = Math.cos(a) * 2.65;
        cy = Math.sin(a) * 2.65;
        cz = Math.sin(a * 2) * 0.22;
      } else {
        // Plectonema real (Wr < 0): 2 alças apicais unidas por 3 cruzamentos torcidos ao longo de X
        cx = Math.sin(a) * 3.55;
        const env = 0.24 + 0.76 * Math.pow(Math.abs(Math.sin(a)), 0.75);
        cy = Math.sin(a * 3) * 0.72 * env;
        cz = Math.cos(a * 3) * 0.56 * env + Math.cos(a) * 0.22;
      }
      centerPts.push(new THREE.Vector3(cx, cy, cz));
    }

    // Transporte paralelo de Bishop (N, B) ao longo da curva central para evitar colapso da hélice
    const ptsA = [];
    const ptsB = [];
    const rHelix = 0.145;
    const twistTurns = topology === 'supercoiled' ? 28 : 20;
    const T = new THREE.Vector3();
    const prevT = new THREE.Vector3();
    const N = new THREE.Vector3();
    const B = new THREE.Vector3();
    const rotAxis = new THREE.Vector3();
    const qStep = new THREE.Quaternion();

    for (let i = 0; i <= segs; i++) {
      const pPrev = centerPts[Math.max(0, i - 1)];
      const pNext = centerPts[Math.min(segs, i + 1)];
      T.subVectors(pNext, pPrev).normalize();
      if (i === 0) {
        const up = Math.abs(T.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
        N.crossVectors(up, T).normalize();
      } else {
        rotAxis.crossVectors(prevT, T);
        const s = rotAxis.length();
        if (s > 1e-6) {
          rotAxis.divideScalar(s);
          const angle = Math.acos(Math.max(-1, Math.min(1, prevT.dot(T))));
          qStep.setFromAxisAngle(rotAxis, angle);
          N.applyQuaternion(qStep);
        }
        N.addScaledVector(T, -N.dot(T)).normalize();
      }
      prevT.copy(T);
      B.crossVectors(T, N).normalize();

      const u = i / segs;
      const twist = u * Math.PI * 2 * (twistTurns * 0.5);
      const cT = Math.cos(twist) * rHelix;
      const sT = Math.sin(twist) * rHelix;
      const off = new THREE.Vector3().addScaledVector(N, cT).addScaledVector(B, sT);
      ptsA.push(centerPts[i].clone().add(off));
      ptsB.push(centerPts[i].clone().sub(off));
    }

    const closed = topology !== 'linear';
    const matA = topology === 'supercoiled' ? matBank.chains[0] : (topology === 'nicked' ? matBank.chains[1] : matBank.chains[2]);
    const matB = matBank.backbone;
    const tubeA = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsA, closed), 140, 0.088, 8, closed), matA);
    const tubeB = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsB, closed), 140, 0.088, 8, closed), matB);
    root.add(tubeA, tubeB);

    // Degraus sutis de pares de base instanciados (1 draw call)
    if (!isBasic) {
      const pool = getMolGeomPool(THREE);
      const step = 3;
      const rungCount = Math.floor(segs / step);
      const rungInst = new THREE.InstancedMesh(pool.cylUnit, matBank.hbondSolid, rungCount);
      const mtx = new THREE.Matrix4();
      for (let k = 0; k < rungCount; k++) {
        const idx = k * step;
        placeCylinderMatrix(THREE, mtx, ptsA[idx], ptsB[idx], 0.028);
        rungInst.setMatrixAt(k, mtx);
      }
      rungInst.instanceMatrix.needsUpdate = true;
      root.add(rungInst);
    }

    // Marcador de quebra: NENHUM em cccDNA; nick em 1 fita em Nicked; pontas DSB em Linear!
    let cutRing = null;
    if (topology === 'nicked') {
      cutRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 8, 20), matBank.hbVal6);
      cutRing.position.copy(ptsA[0]);
      cutRing.userData = { pickable: true, pickMeta: { kind: 'nick', label: 'Quebra de Fita Simples (Nick · relaxa superenrolamento)', title: 'Nick (Quebra Simples)', subtitle: 'ΔLk = 0 (Círculo Aberto)', body: 'A clivagem em apenas uma das fitas libera a tensão torsional, expandindo o anel e retardando sua migração no gel.' } };
      root.add(cutRing);
    } else if (topology === 'linear') {
      cutRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 20), matBank.hbVal6);
      cutRing.position.copy(ptsA[0]);
      const cutEnd = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 20), matBank.hbVal6);
      cutEnd.position.copy(ptsA[ptsA.length - 1]);
      root.add(cutRing, cutEnd);
    }

    group.add(root);
    group.userData.topology = topology;
    group.userData.cutRing = cutRing;
    const lblMap = {
      supercoiled: 'cccDNA Superenrolado (compacto · migra mais rápido)',
      nicked: 'Círculo Aberto / Nicked (relaxado · migra lento)',
      linear: 'DNA Linearizado (corte duplo · tamanho real em pb)'
    };
    group.userData.annotations = [
      { id: 'pl-topo', anchor: makeAnchor(0, 1.55, 0.2), label: lblMap[topology], basicLabel: topology === 'supercoiled' ? 'Anel Superenrolado' : (topology === 'nicked' ? 'Anel Relaxado' : 'DNA Linear'), colorHex: pal.accent, priority: 1 }
    ];
    group.userData.legend = [
      { label: topology === 'supercoiled' ? 'cccDNA (ΔLk < 0)' : (topology === 'nicked' ? 'Nicked (ΔLk = 0)' : 'Linear (DSB)'), colorHex: pal.accent },
      ...(topology !== 'supercoiled' ? [{ label: topology === 'nicked' ? 'Nick (1 fita)' : 'Pontas DSB', colorHex: pal.danger }] : [])
    ];
    group.userData.focusPresets = [
      { label: 'cccDNA (Super)', target: [0, 0, 0], radius: 9.5, plasmidTopo: 'supercoiled' },
      { label: 'Nicked (Relax.)', target: [0, 0, 0], radius: 9.5, plasmidTopo: 'nicked' },
      { label: 'Linear', target: [0, 0, 0], radius: 10.2, plasmidTopo: 'linear' }
    ];
    return group;
  }

  // ── MONTAGEM GOLDEN GATE (MoClo Type IIS): Arcos proporcionais em pb + Overhangs 4 nt reais + Corte Interno BsaI! ──
  const list = Array.isArray(parts) && parts.length ? parts : [{ label: 'Promotor' }, { label: 'RBS' }, { label: 'CDS' }, { label: 'Terminador' }];
  const R = 2.45;
  const gapRad = valid ? 0.08 : 0.22;
  const partHexes = [pal.accent, pal.strandLead, pal.strandLag, pal.success, pal.warn, pal.apolar];
  const weights = list.map((pt) => Math.max(20, String(pt.sequence || '').length || 35));
  const totalW = weights.reduce((a, b) => a + b, 0);
  const availAngle = Math.PI * 2 - gapRad * list.length;

  let curAngle = 0;
  let internalCutAnchor = null;
  let internalCutMarker = null;
  const ovMarkers = [];
  const arrowGeo = new THREE.CylinderGeometry(0.01, 0.28, 0.44, 10);
  const upY = new THREE.Vector3(0, 1, 0);

  // Arco discreto do backbone receptor apenas quando a montagem é inválida (evita anel fantasma atrás de plasmídeo válido)
  if (!isBasic && !valid) {
    const vecRing = new THREE.Mesh(
      new THREE.TorusGeometry(R, 0.055, 8, 64),
      matBank.makeEnzymeShell(pal.muted, { opacity: 0.24 })
    );
    vecRing.position.z = -0.22;
    root.add(vecRing);
  }

  list.forEach((pt, idx) => {
    const span = (weights[idx] / totalW) * availAngle;
    const aStart = curAngle;
    const aEnd = curAngle + span;
    curAngle = aEnd + gapRad;
    const midA = (aStart + aEnd) * 0.5;
    const seqUp = String(pt.sequence || '').toUpperCase();
    const hasInternalSite = !valid && (seqUp.includes('GGTCTC') || seqUp.includes('GAGACC') || seqUp.includes('CGTCTC') || String(pt.name || pt.label || '').toLowerCase().includes('bsai'));
    const radialShift = hasInternalSite ? 0.52 : (valid ? 0 : 0.18);
    const ox = Math.cos(midA) * radialShift;
    const oy = Math.sin(midA) * radialShift;

    const segPts = [];
    for (let s = 0; s <= 14; s++) {
      const a = aStart + (s / 14) * (aEnd - aStart);
      segPts.push(new THREE.Vector3(Math.cos(a) * R + ox, Math.sin(a) * R + oy, Math.sin(a * 3) * 0.14));
    }
    const pMat = hasInternalSite ? matBank.hbVal6 : matBank.chains[idx % matBank.chains.length];
    const partName = pt.label || pt.name || `Parte #${idx + 1}`;
    const bpLen = String(pt.sequence || '').length || weights[idx];
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(segPts), 24, 0.18, 10, false), pMat);
    mesh.userData = {
      pickable: true,
      pickMeta: {
        kind: 'gg_part',
        label: `${partName} (${bpLen} pb · ${enzyme})${hasInternalSite ? ' · ⚠ Sítio interno!' : ''}`,
        title: partName,
        subtitle: hasInternalSite ? `Sítio interno ${enzyme} (GGTCTC) cliva a peça!` : `Overhangs ${pt.overhang5 || '5\''} → ${pt.overhang3 || '3\''} (${bpLen} pb)`,
        body: hasInternalSite
          ? `A enzima ${enzyme} reconhece um sítio interno não domesticado dentro desta CDS, fragmentando o construto!`
          : 'Enzimas Type IIS clivam fora do sítio de reconhecimento, permitindo montagem scarless em tubo único.'
      }
    };
    root.add(mesh);

    // Ponta direcional 5'→3' tangencial em cada parte genética MoClo
    const pLast = segPts[segPts.length - 1];
    const pPrev = segPts[segPts.length - 2];
    const dirTan = new THREE.Vector3().subVectors(pLast, pPrev).normalize();
    const head = new THREE.Mesh(arrowGeo, pMat);
    head.position.copy(pLast).addScaledVector(dirTan, 0.14);
    head.quaternion.setFromUnitVectors(upY, dirTan);
    head.userData = mesh.userData;
    root.add(head);

    // Sítio de corte interno BsaI na CDS não domesticada + pinça enzimática esculpida Type IIS
    if (hasInternalSite) {
      const cutPos = segPts[Math.floor(segPts.length / 2)].clone();
      internalCutMarker = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.085, 10, 22), matBank.hbVal6);
      internalCutMarker.position.copy(cutPos);
      internalCutMarker.userData = { pickable: true, pickMeta: { kind: 'gg_cut', label: `Corte Interno Indesejado (${enzyme} · GGTCTC na CDS)`, title: `Clivagem Interna ${enzyme}`, subtitle: 'Falha de domesticação da CDS', body: 'Remova o sítio GGTCTC com uma mutação sinônima (otimização de códons) antes da montagem Golden Gate.' } };
      root.add(internalCutMarker);
      if (!isBasic) {
        const bsaClamp = new THREE.Mesh(
          buildOrganicSurfaceGeometry(THREE, [
            { dir: [-0.6, 0.6, 0.2], r: 0.42, sharp: 1.8 },
            { dir: [0.6, -0.5, 0.2], r: 0.40, sharp: 1.8 }
          ], 1),
          matBank.makeBioDomainMat(pal.danger, { roughness: 0.36, sheen: 0.45, vertexColors: true, allowClip: false })
        );
        bsaClamp.position.copy(cutPos).add(new THREE.Vector3(0, 0, -0.35));
        bsaClamp.userData = internalCutMarker.userData;
        root.add(bsaClamp);
      }
      internalCutAnchor = makeAnchor(cutPos.x, cutPos.y + 0.55, cutPos.z + 0.2);
    }

    // Marcador de overhang coesivo 4 nt na junção (sempre dourado se os overhangs casam!)
    if (!isBasic) {
      const ovAngle = aEnd + gapRad * 0.5;
      const ovSeq = pt.overhang3 || '4 nt';
      const ov = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), matBank.atpGlow);
      ov.position.set(Math.cos(ovAngle) * (R + radialShift * 0.35), Math.sin(ovAngle) * (R + radialShift * 0.35), 0);
      ov.userData = {
        pickable: true,
        pickMeta: {
          kind: 'gg_overhang',
          label: `Overhang coesivo 4 nt: 5'-${ovSeq}-3'`,
          title: `Junção Overhang ${ovSeq}`,
          subtitle: `Compatível (${enzyme} Type IIS)`,
          body: `Extremidade coesiva de 4 nucleotídeos (${ovSeq}) garantindo montagem direcional ordenada.`
        }
      };
      root.add(ov);
      ovMarkers.push({ mesh: ov, seq: ovSeq, pos: ov.position.clone() });
    }
  });

  group.add(root);
  group.userData.internalCutMarker = internalCutMarker;
  group.userData.ovMarkers = ovMarkers;
  const ovSummary = ovMarkers.map((o) => o.seq).filter((s) => s !== '4 nt').slice(0, 5).join(' · ');

  group.userData.annotations = [
    { id: 'gg-ring', anchor: makeAnchor(0, R + 0.30, 0), label: valid ? `Plasmídeo MoClo (${enzyme} · Válido)` : `Falha MoClo: Sítio Interno ${enzyme}`, basicLabel: valid ? 'Plasmídeo Montado' : `Corte Interno ${enzyme}`, subtitle: 'Montagem Golden Gate', body: valid ? 'Partes genéticas montadas sem cicatrizes usando overhangs compatíveis de 4 nt.' : `Sítio interno de restrição ${enzyme} detectado dentro de uma parte codificante.`, colorHex: valid ? pal.success : pal.danger, priority: 1 },
    ...(internalCutAnchor
      ? [{ id: 'gg-cut', anchor: internalCutAnchor, label: `Corte Interno ${enzyme} (CDS)`, basicLabel: 'Sítio Interno', colorHex: pal.danger, priority: 1 }]
      : [{ id: 'gg-ov', anchor: ovMarkers[0]?.mesh || makeAnchor(R, 0, 0.2), label: ovSummary ? `Overhangs 4 nt: ${ovSummary}` : 'Overhangs Coesivos (4 nt)', basicLabel: 'Encaixe 4 nt', subtitle: 'Extremidades coesivas', body: 'Sequências de 4 nt geradas por enzimas Type IIS garantindo montagem ordenada.', colorHex: pal.warn, priority: 2 }])
  ];
  group.userData.legend = list.slice(0, 6).map((p, i) => ({
    label: p.label || p.name || `P${i + 1}`,
    colorHex: partHexes[i % partHexes.length]
  }));
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 9.2 },
    ...(internalCutMarker ? [{ label: `Corte ${enzyme}`, target: internalCutMarker.position.clone(), radius: 4.5 }] : [])
  ];
  return group;
}

export function updatePlasmid3dFrame(group, dt, now) {
  if (!group?.userData) return;
  const t = (now || 0) * 0.001;
  const safeDt = Math.min(0.05, Number(dt) || 0.016);
  if (Array.isArray(group.userData.ovMarkers)) {
    group.userData.ovMarkers.forEach((o, i) => {
      o.mesh.scale.setScalar(1 + Math.sin(t * 3.5 + i * 0.9) * 0.14);
    });
  } else if (group.children.length) {
    // Modo topologia (cccDNA / nicked / linear): rotação torsional contínua suave
    group.rotation.y += safeDt * 0.22;
    group.rotation.x = Math.sin(t * 0.9) * 0.08;
  }
}
