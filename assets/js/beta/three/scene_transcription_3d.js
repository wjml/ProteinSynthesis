/**
 * assets/js/beta/three/scene_transcription_3d.js
 * Cena Three.js 3D de Transcrição & Spliceossomo:
 * - Dupla-hélice B-DNA abrindo em bolha de transcrição (~12 pb)
 * - RNA Pol II (eucarioto) ou RNA Pol + σ⁷⁰ (procarioto) translúcida
 * - Híbrido RNA:DNA, cauda pré-RNAm com Cap 5' (m⁷G), Spliceossomo + Laço Lariat e Cauda Poli-A
 */

function addTube(THREE, parent, pts, radius, mat, segs = 48) {
  if (pts.length < 2) return;
  const curve = new THREE.CatmullRomCurve3(pts);
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 9, false), mat));
}

export function buildTranscription3dScene(THREE, opts = {}, matBank) {
  const {
    org = 'euk',
    step = 0,
    phases = {},
    altSplice = false,
    rnaLen = 18
  } = opts;

  const group = new THREE.Group();
  const isEuk = org !== 'prok';
  const pal = matBank.palette;
  const maxStep = Math.max(1, phases.done || phases.polyA || 10);
  const frac = Math.max(0, Math.min(1, step / maxStep));

  // 1. Dupla-hélice B-DNA com bolha de transcrição deslizante
  const bubbleCenter = -3.0 + Math.min(1, frac * 1.35) * 5.2;
  const topPts = [];
  const botPts = [];
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const x = (t - 0.5) * 11.4;
    const dist = Math.abs(x - bubbleCenter);
    const inBubble = step > 0 && dist < 2.2;
    const open = inBubble ? Math.cos((dist / 2.2) * (Math.PI / 2)) * 1.15 : 0;
    const ang = i * 0.62;
    topPts.push(new THREE.Vector3(x, Math.cos(ang) * 0.58 + open, Math.sin(ang) * (inBubble ? 0.25 : 0.58)));
    botPts.push(new THREE.Vector3(x, -Math.cos(ang) * 0.58 - open, -Math.sin(ang) * (inBubble ? 0.25 : 0.58)));
  }
  addTube(THREE, group, topPts, 0.11, matBank.backbone, 72);
  addTube(THREE, group, botPts, 0.11, matBank.chains[1], 72);

  // 2. RNA Polimerase translúcida envolvendo a bolha
  const polMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.accent),
    roughness: 0.26,
    metalness: 0.16,
    transparent: true,
    opacity: 0.45
  });
  const pol = new THREE.Mesh(new THREE.SphereGeometry(1.75, 22, 18), polMat);
  pol.scale.set(1.32, 0.95, 0.92);
  pol.position.set(bubbleCenter, 0, 0);
  pol.userData = {
    pickable: true,
    pickMeta: { kind: 'rnapol', label: isEuk ? 'RNA Polimerase II (CTD-Ser2P/Ser5P)' : 'RNA Polimerase (core + σ⁷⁰)' }
  };
  group.add(pol);

  // 3. Pré-RNAm saindo (5'→3') + Cap 5' + Splicing Lariat + Cauda Poli-A
  const rnaProgress = Math.max(0.15, Math.min(1, frac * 1.4));
  const rnaCount = Math.max(4, Math.round(Math.min(20, rnaLen) * rnaProgress));
  const rnaPts = [];
  for (let i = 0; i < rnaCount; i++) {
    const u = i / Math.max(1, rnaCount - 1);
    rnaPts.push(new THREE.Vector3(
      bubbleCenter + 0.6 - u * 4.4,
      -0.35 + u * 2.4 + Math.sin(u * Math.PI * 3) * 0.25,
      0.35 + Math.cos(u * Math.PI * 2) * 0.35
    ));
  }
  addTube(THREE, group, rnaPts, 0.10, matBank.chains[2], 44);

  // Cap 5' (m⁷G) na ponta 5' do RNA em eucariotos
  if (isEuk && rnaPts.length >= 2 && step >= (phases.cap5 || 1)) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), matBank.disulfide);
    cap.position.copy(rnaPts[rnaPts.length - 1]);
    cap.userData = { pickable: true, pickMeta: { kind: 'cap5', label: "Cap 5' (7-metilguanosina · m⁷G)" } };
    group.add(cap);
  }

  // Spliceossomo + Laço Lariat do íntron (eucarioto) ou grampo GC (procarioto)
  const spliceStep = phases.spliceAttack || phases.spliceLariat || 5;
  if (isEuk && step >= spliceStep) {
    const spliceGroup = new THREE.Group();
    spliceGroup.position.set(bubbleCenter - 2.2, 2.05, 0.55);
    const lariat = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.085, 10, 24), altSplice ? matBank.hbVal6 : matBank.disulfide);
    lariat.userData = {
      pickable: true,
      pickMeta: { kind: 'lariat', label: altSplice ? 'Splicing Alternativo (Exon Skipping + Lariat)' : 'Laço Lariat (Íntron excisado · U2/U6)' }
    };
    spliceGroup.add(lariat);
    group.add(spliceGroup);
    group.userData.lariatGroup = spliceGroup;
  } else if (!isEuk && frac > 0.7) {
    // Grampo terminador GC em procariotos
    const hairpin = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.08, 10, 20), matBank.hbVal6);
    hairpin.position.set(bubbleCenter - 1.8, 1.85, 0.45);
    group.add(hairpin);
  }

  // Cauda Poli-A na extremidade 3'
  if (isEuk && step >= (phases.polyA || maxStep - 1)) {
    const polyPts = [
      rnaPts[0].clone(),
      rnaPts[0].clone().add(new THREE.Vector3(1.1, -0.55, 0.45)),
      rnaPts[0].clone().add(new THREE.Vector3(2.2, -0.85, 0.25))
    ];
    addTube(THREE, group, polyPts, 0.095, matBank.basic, 16);
  }

  return group;
}

export function updateTranscription3dFrame(group, dt) {
  if (group?.userData?.lariatGroup) group.userData.lariatGroup.rotation.y += dt * 1.05;
}
