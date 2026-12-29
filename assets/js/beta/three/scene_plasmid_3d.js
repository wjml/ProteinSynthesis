/**
 * assets/js/beta/three/scene_plasmid_3d.js
 * Expansão E7: Plasmídeo Superenrolado (cccDNA plectonêmico vs. Nicked vs. Linear)
 * & Montagem Golden Gate (MoClo Type IIS com overhangs coesivos de 4 nt) em 3D.
 */

export function getPlasmid3dTopologyKey(opts = {}) {
  const partsLen = Array.isArray(opts.parts) ? opts.parts.length : 4;
  return `${opts.mode || 'goldengate'}|${opts.topology || 'supercoiled'}|${opts.valid !== false ? 1 : 0}|${partsLen}|${opts.detailLevel || 'intermediate'}`;
}

export function buildPlasmid3dScene(THREE, opts = {}, matBank) {
  const {
    mode = 'goldengate',
    topology = 'supercoiled',
    valid = true,
    enzyme = 'BsaI',
    parts = [
      { label: 'Promotor', role: 'promoter' },
      { label: 'RBS', role: 'rbs' },
      { label: 'CDS', role: 'cds' },
      { label: 'Terminador', role: 'terminator' }
    ],
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const root = new THREE.Group();
  root.userData.animRole = 'plasmid-spin';

  if (mode === 'topology') {
    // ── TOPOLOGIA DE PLASMÍDEO: Superenrolado (cccDNA plectonêmico) vs. Nicked vs. Linear ──
    const segs = 96;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = u * Math.PI * 2;
      if (topology === 'linear') {
        pts.push(new THREE.Vector3((u - 0.5) * 8.6, Math.sin(u * Math.PI * 3) * 0.65, Math.cos(u * Math.PI * 3) * 0.45));
      } else if (topology === 'nicked') {
        pts.push(new THREE.Vector3(Math.cos(a) * 2.65, Math.sin(a) * 2.65, Math.sin(a * 2) * 0.22));
      } else {
        // Super-hélice plectonêmica compacta (figura-8 / trança fechada -> migra mais rápido no gel!)
        const x = Math.sin(a) * 3.2;
        const y = Math.sin(a * 2) * 1.15;
        const z = Math.cos(a * 3) * 0.55;
        pts.push(new THREE.Vector3(x, y, z));
      }
    }
    const closed = topology !== 'linear';
    const curve = new THREE.CatmullRomCurve3(pts, closed);
    const mat = topology === 'supercoiled' ? matBank.chains[0] : (topology === 'nicked' ? matBank.chains[1] : matBank.chains[2]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.14, 10, closed), mat));

    // Sítio de corte / nick destacado
    if (topology !== 'supercoiled') {
      const cut = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 20), matBank.hbVal6);
      cut.position.copy(pts[0]);
      root.add(cut);
    }

    group.add(root);
    const lblMap = {
      supercoiled: 'cccDNA Superenrolado (compacto · migra rápido)',
      nicked: 'Círculo Aberto / Nicked (relaxado · migra lento)',
      linear: 'DNA Linearizado (corte duplo · tamanho real em pb)'
    };
    group.userData.annotations = [
      { id: 'pl-topo', anchor: [0, 1.45, 0.2], label: lblMap[topology] || lblMap.supercoiled, basicLabel: topology === 'supercoiled' ? 'Anel Superenrolado' : 'DNA Aberto', colorHex: pal.accent, priority: 1 }
    ];
    group.userData.legend = [
      { label: topology === 'supercoiled' ? 'Superenrolado (ΔLk < 0)' : (topology === 'nicked' ? 'Nicked (ΔLk = 0)' : 'Linear'), colorHex: pal.accent }
    ];
    return group;
  }

  // ── MONTAGEM GOLDEN GATE (MoClo Type IIS): Anel segmentado por peças + overhangs coesivos 4 nt ──
  const list = Array.isArray(parts) && parts.length ? parts : [{ label: 'Promotor' }, { label: 'RBS' }, { label: 'CDS' }, { label: 'Terminador' }];
  const nParts = list.length;
  const R = 2.45;
  const gapRad = valid ? 0.08 : 0.34;
  const arcPerPart = (Math.PI * 2) / nParts;
  const partHexes = [pal.accent, pal.strandLead, pal.strandLag, pal.success, pal.warn, pal.apolar];

  list.forEach((pt, idx) => {
    const aStart = idx * arcPerPart + gapRad * 0.5;
    const aEnd = (idx + 1) * arcPerPart - gapRad * 0.5;
    const radialShift = valid ? 0 : 0.65;
    const midA = (aStart + aEnd) * 0.5;
    const ox = Math.cos(midA) * radialShift;
    const oy = Math.sin(midA) * radialShift;
    const segPts = [];
    for (let s = 0; s <= 14; s++) {
      const a = aStart + (s / 14) * (aEnd - aStart);
      segPts.push(new THREE.Vector3(Math.cos(a) * R + ox, Math.sin(a) * R + oy, Math.sin(a * 3) * 0.14));
    }
    const pMat = matBank.chains[idx % matBank.chains.length];
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(segPts), 24, 0.18, 10, false), pMat);
    mesh.userData = {
      pickable: true,
      pickMeta: {
        kind: 'gg_part',
        label: `Parte #${idx + 1}: ${pt.label || pt.name || 'Módulo'} (${enzyme})`,
        title: pt.label || pt.name || `Parte #${idx + 1}`,
        subtitle: valid ? `Overhangs coesivos 4 nt compatíveis (${enzyme})` : `Conflito de montagem (${enzyme})`,
        body: 'Enzimas Type IIS clivam fora do sítio de reconhecimento, permitindo montagem sem cicatriz (scarless) em tubo único.'
      }
    };
    root.add(mesh);

    // Marcador de overhang coesivo 4 nt na junção
    if (!isBasic) {
      const ov = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), valid ? matBank.atpGlow : matBank.hbVal6);
      ov.position.set(Math.cos(aEnd + gapRad * 0.5) * (R + radialShift * 0.5), Math.sin(aEnd + gapRad * 0.5) * (R + radialShift * 0.5), 0);
      root.add(ov);
    }
  });

  group.add(root);
  group.userData.annotations = [
    { id: 'gg-ring', anchor: [0, R + 0.35, 0], label: valid ? `Plasmídeo MoClo (${enzyme} · Válido)` : `Falha na Montagem (${enzyme})`, basicLabel: valid ? 'Plasmídeo Montado' : 'Peças Incompatíveis', colorHex: valid ? pal.success : pal.danger, priority: 1 },
    { id: 'gg-ov', anchor: [R, 0, 0.2], label: 'Overhangs Coesivos (4 nt)', basicLabel: 'Encaixe 4 nt', colorHex: '#f59e0b', priority: 2 }
  ];
  group.userData.legend = list.slice(0, 4).map((p, i) => ({
    label: p.label || p.name || `P${i + 1}`,
    colorHex: partHexes[i % partHexes.length]
  }));
  return group;
}

export function updatePlasmid3dFrame(group, dt) {
  if (!group) return;
  group.children.forEach((c) => {
    if (c.userData?.animRole === 'plasmid-spin') c.rotation.y += dt * 0.28;
  });
}
