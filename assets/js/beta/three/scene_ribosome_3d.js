/**
 * assets/js/beta/three/scene_ribosome_3d.js
 * Cena Three.js 3D do Ribossomo 70S/80S:
 * - Subunidades translúcidas (60S+40S ou 50S+30S) revelando sítios E / P / A e PTC
 * - Fita de RNAm atravessando o canal + 3 tRNAs em L carregando aminoácidos
 * - Cadeia polipeptídica emergindo pelo túnel de saída crescendo conforme `stepIdx`
 */

function addTube(THREE, parent, pts, radius, mat, segs = 40) {
  if (pts.length < 2) return;
  const curve = new THREE.CatmullRomCurve3(pts);
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 9, false), mat));
}

export function buildRibosome3dScene(THREE, opts = {}, matBank) {
  const {
    org = 'euk',
    stepIdx = 0,
    protein = []
  } = opts;

  const group = new THREE.Group();
  const isEuk = org !== 'prok';
  const pal = matBank.palette;

  // Subunidades ribossomais semi-translúcidas (deixam ver tRNAs e PTC por dentro)
  const largeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.accent),
    roughness: 0.28,
    metalness: 0.14,
    transparent: true,
    opacity: 0.44
  });
  const smallMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.strandLead),
    roughness: 0.30,
    metalness: 0.14,
    transparent: true,
    opacity: 0.46
  });

  const largeSub = new THREE.Mesh(new THREE.SphereGeometry(2.35, 24, 20), largeMat);
  largeSub.scale.set(1.28, 0.92, 0.88);
  largeSub.position.set(0, 1.35, 0);
  largeSub.userData = {
    pickable: true,
    pickMeta: { kind: 'large', label: isEuk ? 'Subunidade Maior 60S (28S rRNA · PTC)' : 'Subunidade Maior 50S (23S rRNA · PTC)' }
  };

  const smallSub = new THREE.Mesh(new THREE.SphereGeometry(1.75, 22, 18), smallMat);
  smallSub.scale.set(1.38, 0.62, 0.86);
  smallSub.position.set(0, -1.25, 0);
  smallSub.userData = {
    pickable: true,
    pickMeta: { kind: 'small', label: isEuk ? 'Subunidade Menor 40S (decodificação)' : 'Subunidade Menor 30S (Shine-Dalgarno)' }
  };
  group.add(largeSub, smallSub);

  // Centro Peptidil Transferase (PTC) em destaque dourado
  const ptc = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 10, 22), matBank.disulfide);
  ptc.position.set(0.15, 0.95, 0.35);
  ptc.userData = { pickable: true, pickMeta: { kind: 'ptc', label: 'Centro Peptidil Transferase (PTC · Ribozima)' } };
  group.add(ptc);

  // Fita de RNAm 5'→3' atravessando o canal entre as subunidades
  const mrnaPts = [];
  for (let i = 0; i < 19; i++) {
    const t = i / 18;
    const x = (t - 0.5) * 9.2;
    const y = -0.35 + Math.sin(t * Math.PI * 2) * 0.16;
    const z = Math.cos(t * Math.PI * 2) * 0.18;
    mrnaPts.push(new THREE.Vector3(x, y, z));
  }
  addTube(THREE, group, mrnaPts, 0.10, matBank.chains[2], 56);

  // Marcadores dos 3 sítios E / P / A no RNAm + tRNAs em L
  const sites = [
    { id: 'E', x: -1.45, mat: matBank.backbone, label: 'Sítio E (Saída · tRNA descarregado)', kind: 'trna_e' },
    { id: 'P', x: 0, mat: matBank.chains[0], label: 'Sítio P (Peptidil-tRNA)', kind: 'trna_p' },
    { id: 'A', x: 1.45, mat: matBank.chains[1], label: 'Sítio A (Aminoacil-tRNA entrante)', kind: 'trna_a' }
  ];
  const aaGeo = new THREE.SphereGeometry(0.28, 14, 12);
  const trnaGroup = new THREE.Group();
  sites.forEach((s, idx) => {
    const activeSite = stepIdx > 0 || idx === 1;
    if (!activeSite && idx === 0) return;
    const lPts = [
      new THREE.Vector3(s.x, -0.25, 0.12),
      new THREE.Vector3(s.x, 0.65, 0.25),
      new THREE.Vector3(s.x + 0.32, 1.15, 0.12)
    ];
    addTube(THREE, trnaGroup, lPts, 0.11, s.mat, 18);
    const aaMesh = new THREE.Mesh(aaGeo, idx === 2 ? matBank.basic : matBank.polar);
    aaMesh.position.set(s.x + 0.35, 1.32, 0.10);
    aaMesh.userData = { pickable: true, pickMeta: { kind: s.kind, label: s.label } };
    trnaGroup.add(aaMesh);
  });
  group.add(trnaGroup);

  // Cadeia polipeptídica emergindo pelo túnel de saída (cresce com stepIdx)
  const pepLen = Math.max(2, Math.min(18, Number(stepIdx) || protein.length || 4));
  const pepPts = [];
  for (let i = 0; i < pepLen; i++) {
    const ang = i * 0.9;
    pepPts.push(new THREE.Vector3(
      0.15 + Math.cos(ang) * (0.28 + i * 0.04),
      1.35 + i * 0.28,
      0.1 + Math.sin(ang) * (0.28 + i * 0.04)
    ));
  }
  addTube(THREE, group, pepPts, 0.09, matBank.apolar, pepLen * 4);
  pepPts.forEach((p, idx) => {
    const res = protein[idx];
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), matBank.chemForType(res?.type || 'Apolar'));
    bead.position.copy(p);
    group.add(bead);
  });

  group.userData.ptc = ptc;
  return group;
}

export function updateRibosome3dFrame(group, dt) {
  if (group?.userData?.ptc) group.userData.ptc.rotation.z += dt * 1.1;
}
