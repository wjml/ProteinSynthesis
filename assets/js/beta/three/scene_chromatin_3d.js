/**
 * assets/js/beta/three/scene_chromatin_3d.js
 * Cena Three.js 3D de Cromatina & Nucleossomos (Epigenética):
 * - 6 octâmeros de histonas (H2A/H2B/H3/H4) com compactação contínua conforme `opennessPct`
 * - Dupla-hélice de DNA dando ~1,65 volta em cada octâmero + DNA linker
 * - Marcas epigenéticas clicáveis: Acetilação HAT (Ac) nas caudas e Metilação CpG (Me) no linker
 */

function addTube(THREE, parent, pts, radius, mat, segs = 96) {
  if (pts.length < 2) return;
  const curve = new THREE.CatmullRomCurve3(pts);
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 8, false), mat));
}

export function buildChromatin3dScene(THREE, opts = {}, matBank) {
  const {
    meth = 15,
    acet = 85,
    opennessPct = 80,
    impKey = 'normal_15q'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const open = Math.max(0, Math.min(1, Number(opennessPct) / 100));
  const methFrac = Math.max(0, Math.min(1, Number(meth) / 100));
  const acetFrac = Math.max(0, Math.min(1, Number(acet) / 100));

  const nucCount = 6;
  const spacing = 1.35 + open * 1.15;
  const zigRadius = (1 - open) * 1.25 + 0.18;

  const histoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.accent),
    roughness: 0.34,
    metalness: 0.16
  });
  const histoneRimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.iridescentEnd),
    roughness: 0.32,
    metalness: 0.20
  });
  const acMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.success),
    emissive: new THREE.Color(pal.success),
    emissiveIntensity: 0.24,
    roughness: 0.25,
    metalness: 0.12
  });
  const meMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.danger),
    emissive: new THREE.Color(pal.danger),
    emissiveIntensity: 0.24,
    roughness: 0.28,
    metalness: 0.14
  });

  const histGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.56, 22);
  const rimGeo = new THREE.CylinderGeometry(0.71, 0.71, 0.12, 22);
  const markGeo = new THREE.SphereGeometry(0.16, 12, 10);

  const strandA = [];
  const strandB = [];
  const acCount = Math.round(acetFrac * nucCount * 2);
  const meCount = Math.round(methFrac * nucCount * 2);
  let acPlaced = 0;
  let mePlaced = 0;

  const fiber = new THREE.Group();
  fiber.userData.animRole = 'chromatin-fiber';

  for (let i = 0; i < nucCount; i++) {
    const t = i - (nucCount - 1) / 2;
    const angle = i * (1.05 + (1 - open) * 1.15);
    const cx = t * spacing;
    const cy = Math.sin(angle) * zigRadius;
    const cz = Math.cos(angle) * zigRadius * 0.72;

    const nuc = new THREE.Group();
    nuc.position.set(cx, cy, cz);
    nuc.rotation.set(0.32 * (1 - open), angle * 0.35, 0.22 * (i % 2 ? 1 : -1));

    const core = new THREE.Mesh(histGeo, histoneMat);
    core.userData = {
      pickable: true,
      pickMeta: { label: `Nucleossomo #${i + 1} · Octâmero de Histonas (H2A/H2B/H3/H4 · ~147 pb)` }
    };
    const rimTop = new THREE.Mesh(rimGeo, histoneRimMat);
    rimTop.position.y = 0.22;
    const rimBot = new THREE.Mesh(rimGeo, histoneRimMat);
    rimBot.position.y = -0.22;
    nuc.add(core, rimTop, rimBot);

    // Caudas acetiladas (Ac) proporcionais a `acet`
    for (let k = 0; k < 2; k++) {
      if (acPlaced < acCount) {
        const ac = new THREE.Mesh(markGeo, acMat);
        ac.position.set((k === 0 ? 1 : -1) * 0.62, k === 0 ? 0.52 : -0.52, 0.35);
        ac.userData = {
          pickable: true,
          pickMeta: { label: `Acetilação HAT (${Math.round(acet)}%) · neutraliza Lys⁺ e abre a cromatina` }
        };
        nuc.add(ac);
        acPlaced++;
      }
    }
    fiber.add(nuc);

    // 1,65 volta de DNA ao redor do octâmero (em coordenadas globais da fibra)
    const wrapSteps = 14;
    const wrapR = 0.84;
    for (let s = 0; s <= wrapSteps; s++) {
      const f = s / wrapSteps;
      const theta = f * Math.PI * 3.3 + i * 0.5;
      const localY = (f - 0.5) * 0.52;
      const px = cx + Math.cos(theta) * wrapR;
      const py = cy + localY;
      const pz = cz + Math.sin(theta) * wrapR;
      strandA.push(new THREE.Vector3(px, py + 0.06, pz));
      strandB.push(new THREE.Vector3(px, py - 0.06, pz));
    }

    // DNA linker entre nucleossomos + marcas CpG metiladas (Me)
    if (i < nucCount - 1) {
      const nextAngle = (i + 1) * (1.05 + (1 - open) * 1.15);
      const nx = (t + 1) * spacing;
      const ny = Math.sin(nextAngle) * zigRadius;
      const nz = Math.cos(nextAngle) * zigRadius * 0.72;
      const mx = (cx + nx) * 0.5;
      const my = (cy + ny) * 0.5;
      const mz = (cz + nz) * 0.5;
      strandA.push(new THREE.Vector3(mx, my + 0.07, mz));
      strandB.push(new THREE.Vector3(mx, my - 0.07, mz));

      for (let m = 0; m < 2; m++) {
        if (mePlaced < meCount) {
          const me = new THREE.Mesh(markGeo, meMat);
          me.position.set(mx + (m === 0 ? -0.18 : 0.18), my + (m === 0 ? 0.24 : -0.24), mz + 0.2);
          me.userData = {
            pickable: true,
            pickMeta: { label: `Metilação CpG / H3K27me3 (${Math.round(meth)}%) · compacta cromatina (${impKey})` }
          };
          fiber.add(me);
          mePlaced++;
        }
      }
    }
  }

  addTube(THREE, fiber, strandA, 0.075, matBank.backbone, 160);
  addTube(THREE, fiber, strandB, 0.075, matBank.chains[1], 160);
  group.add(fiber);

  return group;
}

export function updateChromatin3dFrame(group, _dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  group.children.forEach((child) => {
    if (child.userData?.animRole === 'chromatin-fiber') {
      child.position.y = Math.sin(t * 1.2) * 0.08;
    }
  });
}
