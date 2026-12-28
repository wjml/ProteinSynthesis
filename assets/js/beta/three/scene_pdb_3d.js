/**
 * assets/js/beta/three/scene_pdb_3d.js
 * Renderizador WebGL 3D real para arquivos .pdb / .cif (AlphaFold / RCSB PDB):
 * - Suporta até 1.200 resíduos a 60 fps via TubeGeometry por segmento contínuo + InstancedMesh
 * - Modos de representação: 'cartoon' (ribbon suave), 'backbone' (tubo + Cα), 'cpk' (esferas)
 * - Coloração por Cadeia, pLDDT (AlphaFold) ou Classe Bioquímica
 */

const AA3_TYPE = {
  ALA: 'Apolar', VAL: 'Apolar', LEU: 'Apolar', ILE: 'Apolar', PRO: 'Apolar', PHE: 'Apolar', TRP: 'Apolar', MET: 'Apolar',
  GLY: 'Polar', SER: 'Polar', THR: 'Polar', CYS: 'Polar', TYR: 'Polar', ASN: 'Polar', GLN: 'Polar',
  ASP: 'Ácido', GLU: 'Ácido',
  LYS: 'Básico', ARG: 'Básico', HIS: 'Básico'
};

function colorForResidue(THREE, res, chainIdx, colorMode, palette) {
  if (colorMode === 'plddt') {
    const s = Number(res.plddt) || 0;
    if (s >= 90) return new THREE.Color('#0053d6');
    if (s >= 70) return new THREE.Color('#65cbf3');
    if (s >= 50) return new THREE.Color('#ffdb13');
    return new THREE.Color('#ff7d45');
  }
  if (colorMode === 'chem') {
    const t = AA3_TYPE[String(res.resName || '').toUpperCase()] || 'Apolar';
    if (t === 'Ácido') return new THREE.Color(palette.acid);
    if (t === 'Básico') return new THREE.Color(palette.basic);
    if (t === 'Polar') return new THREE.Color(palette.polar);
    return new THREE.Color(palette.apolar);
  }
  const chainPalette = [palette.accent, palette.strandLead, palette.strandLag, palette.apolar, palette.success, palette.iridescentEnd];
  return new THREE.Color(chainPalette[chainIdx % chainPalette.length]);
}

export function buildPdb3dScene(THREE, parsed, { repr = 'cartoon', colorMode = 'chain' } = {}, matBank) {
  const group = new THREE.Group();
  const residues = (parsed?.residues || []).filter((r) => r && r.CA);
  if (!residues.length) return group;

  // 1. Centralizar e normalizar escala (~10 unidades de diâmetro)
  let cx = 0; let cy = 0; let cz = 0;
  for (const r of residues) { cx += r.CA.x; cy += r.CA.y; cz += r.CA.z; }
  cx /= residues.length; cy /= residues.length; cz /= residues.length;

  let maxR = 1;
  const centered = residues.map((r) => {
    const v = new THREE.Vector3(r.CA.x - cx, r.CA.y - cy, r.CA.z - cz);
    const d = v.length();
    if (d > maxR) maxR = d;
    return { res: r, v };
  });
  const scale = 5.5 / maxR;
  centered.forEach((c) => c.v.multiplyScalar(scale));

  const chainOrder = [...new Set(residues.map((r) => r.chain || 'A'))];
  const chainIndexOf = (ch) => Math.max(0, chainOrder.indexOf(ch || 'A'));

  // 2. Quebrar por cadeia e gaps > 5.0 Å (em coordenadas originais)
  const segments = [];
  let curSeg = null;
  let prevRaw = null;
  for (const item of centered) {
    const ch = item.res.chain || 'A';
    const raw = item.res.CA;
    const gap = prevRaw && curSeg?.chain === ch
      ? Math.hypot(raw.x - prevRaw.x, raw.y - prevRaw.y, raw.z - prevRaw.z)
      : 999;
    if (!curSeg || curSeg.chain !== ch || gap > 5.2) {
      curSeg = { chain: ch, points: [] };
      segments.push(curSeg);
    }
    curSeg.points.push(item.v);
    prevRaw = raw;
  }

  // 3. Ribbon / Backbone contínuo por segmento
  if (repr !== 'cpk') {
    const tubeRadius = repr === 'backbone' ? 0.08 : 0.16;
    for (const seg of segments) {
      if (seg.points.length < 2) continue;
      const curve = new THREE.CatmullRomCurve3(seg.points);
      const tubular = Math.min(260, Math.max(16, seg.points.length * 3));
      const geom = new THREE.TubeGeometry(curve, tubular, tubeRadius, 8, false);
      const mat = colorMode === 'plddt'
        ? matBank.plddt[1]
        : matBank.chains[chainIndexOf(seg.chain) % matBank.chains.length];
      group.add(new THREE.Mesh(geom, mat));
    }
  }

  // 4. InstancedMesh para todos os átomos Cα (60 fps até 1.200 resíduos + raycast)
  const radius = repr === 'cpk' ? 0.34 : (repr === 'backbone' ? 0.16 : 0.12);
  const sphereGeo = new THREE.SphereGeometry(radius, 12, 10);
  const instMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.18
  });
  const instMesh = new THREE.InstancedMesh(sphereGeo, instMat, centered.length);
  const mtx = new THREE.Matrix4();
  const metaList = [];

  for (let i = 0; i < centered.length; i++) {
    const { res, v } = centered[i];
    mtx.makeTranslation(v.x, v.y, v.z);
    instMesh.setMatrixAt(i, mtx);
    instMesh.setColorAt(i, colorForResidue(THREE, res, chainIndexOf(res.chain), colorMode, matBank.palette));
    metaList.push({
      kind: 'pdb',
      resIdx: i,
      label: `${res.resName} ${res.chain}:${res.resSeq}${res.plddt ? ` · pLDDT ${res.plddt.toFixed(1)}` : ''}`
    });
  }
  instMesh.instanceMatrix.needsUpdate = true;
  if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
  instMesh.userData = { pickable: true, instanceMeta: metaList };
  group.add(instMesh);

  return group;
}
