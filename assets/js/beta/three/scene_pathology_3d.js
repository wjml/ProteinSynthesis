/**
 * assets/js/beta/three/scene_pathology_3d.js
 * Expansão E2: Atlas Cap. 5 — Patologia Molecular 3D (Anemia Falciforme, Fibrose Cística CFTR, β-Talassemia):
 * - sickle: HbA solúvel (Estado R Oxi, 4 hemes/tetrâmero) vs. fibras desoxi-HbS (contatos Val6→bolso hidrofóbico)
 *   + Eritrócito 3D bicôncavo -> foice afilada em crescente (sem tubo cortado!)
 * - cftr: Bicamada fosfolipídica + canal CFTR (TMD1/2 + NBD1/2 + domínio R + Cl⁻ + Corte)
 *   vs. ΔF508 enquadrado + membrana RE + Proteassomo 26S + Ubiquitinas + Muco apical espesso (+ Corte)
 * - thalassemia: Ribossomo 80S + β-globina 146 aa vs. parada prematura UAG (eRF1 em L no Sítio A + peptídeo truncado 15 aa + EJC/UPF1)
 */

import { buildOrganicSurfaceGeometry, buildLipidBilayerInstanced, buildPorphyrinHemeGroup, buildBishopRibbonGeometry, buildTrnaLShape } from './mol_primitives_3d.js';
import { buildRibosomeSculptedGroup } from './mol_choreo_3d.js';

export function getPathology3dTopologyKey(opts = {}) {
  return `${opts.diseaseKey || 'sickle'}|${opts.isMut ? 1 : 0}|${opts.deoxy ? 1 : 0}|${opts.detailLevel || 'intermediate'}`;
}

function buildErythrocyteMesh(THREE, matBank, { isSickle = false, detailLevel = 'intermediate' } = {}) {
  const det = detailLevel === 'basic' ? 2 : 3;
  const mat = matBank.makeBioDomainMat(matBank.palette.danger, { roughness: 0.36, sheen: 0.45, vertexColors: true, allowClip: false });
  if (isSickle) {
    // Foice rígida contínua via Bishop Ribbon elíptico afilado (1 único Mesh sedoso com AO, sem "colar de contas"!)
    const pts = [
      new THREE.Vector3(-1.38, 1.04, 0),
      new THREE.Vector3(-0.78, -0.32, 0.14),
      new THREE.Vector3(0.42, -0.78, 0.08),
      new THREE.Vector3(1.42, -0.14, -0.05)
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const segs = detailLevel === 'basic' ? 18 : 28;
    const curvePts = [];
    const styles = [];
    const baseCol = new THREE.Color(matBank.palette.danger);
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      curvePts.push(curve.getPoint(u));
      const sinU = Math.sin(u * Math.PI);
      const w = Math.max(0.035, Math.pow(sinU, 0.68) * 0.48);
      const h = w * 0.62;
      const ao = 0.80 + 0.20 * sinU;
      styles.push({ w, h, flat: false, color: baseCol.clone().multiplyScalar(ao) });
    }
    const sickleGeo = buildBishopRibbonGeometry(THREE, curvePts, styles, detailLevel === 'basic' ? 12 : 16);
    const sickleMat = matBank.makeBioDomainMat('#ffffff', { roughness: 0.34, sheen: 0.46, vertexColors: true, allowClip: false });
    const sickleMesh = new THREE.Mesh(sickleGeo, sickleMat);
    sickleMesh.userData = {
      pickable: true,
      pickMeta: {
        kind: 'rbc',
        label: 'Eritrócito Falciforme (crescente rígido · vaso-oclusão)',
        title: 'Hemácia em Foice',
        subtitle: 'Polimerização interna de fibras de desoxi-HbS',
        body: 'Fibras rígidas de desoxi-HbS estiram e afilam a membrana do eritrócito em forma de foice, bloqueando a microcirculação.'
      }
    };
    return sickleMesh;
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

export function updatePathology3dState(group, opts = {}) {
  if (!group?.userData) return;
  const peel = opts.peel || 'micro';
  if (group.userData.macroGroup) group.userData.macroGroup.visible = true;
  if (group.userData.microGroup) group.userData.microGroup.visible = peel !== 'macro';
}

export function buildPathology3dScene(THREE, opts = {}, matBank) {
  const {
    diseaseKey = 'sickle',
    isMut = false,
    deoxy = true,
    peel = 'micro',
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';

  if (diseaseKey === 'cftr') {
    // ── FIBROSE CÍSTICA: Canal CFTR na Bicamada Fosfolipídica (Cutaway em WT e ΔF508!) ──
    const memY = isMut ? 0.55 : 0.10;
    const bilayer = buildLipidBilayerInstanced(THREE, matBank, {
      width: 7.4,
      depth: 4.0,
      holeRadius: isMut ? 0.1 : 1.15,
      yCenter: memY,
      detailLevel
    });
    group.add(bilayer);

    const tmdMat = matBank.makeBioDomainMat(isMut ? pal.danger : pal.accent, { roughness: 0.38, sheen: 0.48, vertexColors: true, allowClip: true });
    const nbdMat = matBank.makeBioDomainMat(pal.strandLead, { roughness: 0.40, sheen: 0.45, vertexColors: true, allowClip: true });

    const channel = new THREE.Group();
    const macroGroup = new THREE.Group();
    if (!isMut) {
      // Canal CFTR dobrado na membrana plasmática (TMD1 + TMD2 + NBD1 + NBD2 + Domínio R)
      const tmd1 = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
        { dir: [-0.6, 0.7, 0], r: 0.85, sharp: 1.8 },
        { dir: [-0.5, -0.7, 0], r: 0.85, sharp: 1.8 }
      ], isBasic ? 1 : 2), tmdMat);
      tmd1.position.set(-0.62, memY + 0.05, 0);
      tmd1.scale.set(0.65, 1.30, 0.85);
      const tmd2 = tmd1.clone();
      tmd2.position.set(0.62, memY + 0.05, 0);
      const nbd1 = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [{ dir: [-0.5, -0.8, 0.2], r: 0.65, sharp: 1.8 }], 2), nbdMat);
      nbd1.position.set(-0.65, memY - 1.55, 0.1);
      const nbd2 = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [{ dir: [0.5, -0.8, -0.2], r: 0.65, sharp: 1.8 }], 2), nbdMat);
      nbd2.position.set(0.65, memY - 1.55, -0.1);
      const rDom = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), matBank.atpGlow);
      rDom.position.set(0, memY - 1.72, 0.45);
      rDom.userData = { pickable: true, pickMeta: { kind: 'cftr_r', label: 'Domínio Regulador R (fosforilado por PKA)', title: 'Domínio R (CFTR)', subtitle: 'Ativação por cAMP / PKA', body: 'A fosforilação do domínio R abre a comporta do canal para o transporte de Cl⁻ dependente de ATP.' } };
      [tmd1, tmd2, nbd1, nbd2].forEach((m) => {
        m.userData = { pickable: true, pickMeta: { kind: 'cftr', label: 'Canal CFTR (WT · Phe508 íntegro)', title: 'Canal CFTR Funcional', subtitle: 'Transporte de íons Cl⁻ dependente de ATP', body: 'Os domínios TMD1/TMD2 formam o poro de cloreto na membrana apical regulado pelos domínios NBD1/NBD2.' } };
      });
      channel.add(tmd1, tmd2, nbd1, nbd2, rDom);

      // Camada periciliar hidratada orgânica ondulada acima da membrana
      const hydro = new THREE.Mesh(
        buildOrganicSurfaceGeometry(THREE, [
          { dir: [-0.9, 0.2, 0.2], r: 1.35, sharp: 1.4 },
          { dir: [0.9, 0.2, -0.2], r: 1.35, sharp: 1.4 },
          { dir: [0, 0.5, 0], r: 1.10, sharp: 1.6 }
        ], isBasic ? 1 : 2),
        matBank.makeEnzymeShell(pal.basic, { opacity: 0.16 })
      );
      hydro.scale.set(2.45, 0.18, 1.32);
      hydro.position.set(0, memY + 1.45, 0);
      macroGroup.add(hydro);

      // Íons Cl⁻ atravessando o poro
      const clIons = [];
      const clGeo = new THREE.SphereGeometry(0.18, 12, 10);
      for (let k = 0; k < 4; k++) {
        const ion = new THREE.Mesh(clGeo, matBank.acMark);
        ion.position.set(0, memY - 1.7 + k * 1.15, 0);
        ion.userData = { pickable: true, pickMeta: { kind: 'cl', label: 'Íon Cloreto (Cl⁻ · hidratação do muco)', title: 'Íon Cl⁻', subtitle: 'Fluxo transmembrana ativo', body: 'A saída de Cl⁻ mantém a camada líquida periciliar hidratada nos brônquios.' } };
        channel.add(ion);
        clIons.push(ion);
      }
      group.userData.clIons = clIons;
    } else {
      // Muco apical desidratado orgânico espesso acima da membrana sem canal CFTR
      const mucus = new THREE.Mesh(
        buildOrganicSurfaceGeometry(THREE, [
          { dir: [-0.9, 0.3, 0.3], r: 1.42, sharp: 1.5 },
          { dir: [0.9, 0.3, -0.3], r: 1.38, sharp: 1.5 },
          { dir: [0, 0.6, 0.1], r: 1.25, sharp: 1.6 }
        ], isBasic ? 1 : 2),
        matBank.makeEnzymeShell(pal.warn, { opacity: 0.26 })
      );
      mucus.scale.set(2.48, 0.34, 1.32);
      mucus.position.set(0, memY + 1.40, 0);
      mucus.userData = { pickable: true, pickMeta: { kind: 'mucus', label: 'Muco Apical Desidratado e Viscoso', title: 'Muco Espesso (Fibrose Cística)', subtitle: 'Ausência de transporte de Cl⁻', body: 'Sem saída de Cl⁻, água não hidrata o lúmen brônquico, acumulando muco espesso propenso a infecções.' } };
      macroGroup.add(mucus);

      // Fita curvada orgânica da membrana do Retículo Endoplasmático (RE) + CFTR ΔF508 mal dobrado
      const erRibbon = new THREE.Mesh(
        buildOrganicSurfaceGeometry(THREE, [
          { dir: [-1, 0, 0.2], r: 1.35, sharp: 1.4 },
          { dir: [1, 0, -0.2], r: 1.35, sharp: 1.4 }
        ], isBasic ? 1 : 2),
        matBank.makeEnzymeShell(pal.strandLead, { opacity: 0.26 })
      );
      erRibbon.scale.set(2.15, 0.11, 1.15);
      erRibbon.position.set(-0.3, -0.55, 0);
      channel.add(erRibbon);

      const misfold = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
        { dir: [0.8, 0.4, 0.3], r: 0.85, sharp: 1.7 },
        { dir: [-0.7, -0.5, -0.4], r: 0.78, sharp: 1.8 },
        { dir: [0.2, -0.8, 0.5], r: 0.70, sharp: 1.9 }
      ], 2), tmdMat);
      misfold.position.set(-0.45, -1.22, 0);
      misfold.userData = { pickable: true, pickMeta: { kind: 'cftr_mut', label: 'CFTR ΔF508 (mal dobrado · retido no RE)', title: 'CFTR ΔF508 (Fibrose Cística)', subtitle: 'Deleção in-frame de Phe508 no NBD1', body: 'A perda de Phe508 impede o dobramento correto; o canal é marcado com ubiquitinas e degradado no Proteassomo 26S (ERAD).' } };
      channel.add(misfold);

      // Cadeia de poli-ubiquitina dourada + barril do Proteassomo 26S (ERAD)
      const ubGeo = new THREE.SphereGeometry(0.18, 12, 10);
      for (let u = 0; u < 4; u++) {
        const ub = new THREE.Mesh(ubGeo, matBank.disulfide);
        ub.position.set(0.35 + u * 0.30, -1.05 + Math.sin(u * 1.2) * 0.18, 0.32);
        ub.userData = { pickable: true, pickMeta: { kind: 'ubiquitin', label: 'Cadeia Poli-Ubiquitina (sinal ERAD)', title: 'Poli-Ubiquitina', subtitle: 'Marcação para degradação', body: 'Sinaliza a proteína mal dobrada para extração do RE e degradação proteassomal.' } };
        channel.add(ub);
      }
      // Proteassomo 26S multicamadas: core 20S (4 anéis α-β-β-α) + 2 tampas regulatórias 19S esculpidas
      const prot26s = new THREE.Group();
      const protMeta = { kind: 'proteasome', label: 'Proteassomo 26S (via ERAD · degrada ΔF508)', title: 'Proteassomo 26S', subtitle: 'Controle de qualidade do RE (ERAD)', body: 'Degrada a proteína CFTR ΔF508 ubiquitinada antes que ela alcance a membrana plasmática.' };
      const ringGeo20 = new THREE.TorusGeometry(0.40, 0.115, 8, 20);
      const alphaRingMat = matBank.makeBioDomainMat(pal.warn, { roughness: 0.40, sheen: 0.40, vertexColors: false, allowClip: true });
      const betaRingMat = matBank.makeBioDomainMat(pal.danger, { roughness: 0.42, sheen: 0.36, vertexColors: false, allowClip: true });
      [-0.36, -0.12, 0.12, 0.36].forEach((ry, ri) => {
        const ring = new THREE.Mesh(ringGeo20, (ri === 0 || ri === 3) ? alphaRingMat : betaRingMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = ry;
        ring.userData = { pickable: true, pickMeta: protMeta };
        prot26s.add(ring);
      });
      const cap19Geo = buildOrganicSurfaceGeometry(THREE, [
        { dir: [-0.5, 0.5, 0.2], r: 0.38, sharp: 1.8 },
        { dir: [0.5, 0.4, -0.2], r: 0.36, sharp: 1.8 }
      ], isBasic ? 1 : 2);
      const cap19Mat = matBank.makeBioDomainMat(pal.strandLead, { roughness: 0.36, sheen: 0.45, vertexColors: true, allowClip: true });
      const capTop = new THREE.Mesh(cap19Geo, cap19Mat);
      capTop.position.set(0, 0.62, 0);
      capTop.userData = { pickable: true, pickMeta: protMeta };
      const capBot = new THREE.Mesh(cap19Geo, cap19Mat);
      capBot.position.set(0, -0.62, 0);
      capBot.rotation.z = Math.PI;
      capBot.userData = { pickable: true, pickMeta: protMeta };
      prot26s.add(capTop, capBot);
      prot26s.position.set(2.15, -1.22, 0.10);
      channel.add(prot26s);
    }

    group.add(channel, macroGroup);
    group.userData.microGroup = channel;
    group.userData.macroGroup = macroGroup;
    group.userData.supportsCutaway = true;
    group.userData.cutawayOffset = 0.25;
    group.userData.annotations = isMut
      ? [
        { id: 'cf-muc', anchor: [-2.0, memY + 1.15, 0], label: 'Muco Espesso (Sem CFTR)', basicLabel: 'Muco Espesso', colorHex: pal.warn, priority: 1 },
        { id: 'cf-mut', anchor: [-0.45, -1.15, 0.3], label: 'CFTR ΔF508 + Ub (RE)', basicLabel: 'Proteína Retida', colorHex: pal.danger, priority: 1, visibleWhen: () => Boolean(group.userData.microGroup?.visible) },
        { id: 'cf-prot', anchor: [2.15, -0.55, 0.2], label: 'Proteassomo 26S (ERAD)', colorHex: pal.warn, priority: 2, visibleWhen: () => Boolean(group.userData.microGroup?.visible) }
      ]
      : [
        { id: 'cf-poro', anchor: [0, memY + 1.15, 0.2], label: 'Fluxo Cl⁻ (CFTR Ativo)', basicLabel: 'Íons Cl⁻ Saindo', colorHex: pal.success, priority: 1, visibleWhen: () => Boolean(group.userData.microGroup?.visible) },
        { id: 'cf-mem', anchor: [-2.4, memY + 0.65, 0], label: 'Bicamada Lipídica', basicLabel: 'Membrana Celular', colorHex: pal.polar, priority: 1 },
        { id: 'cf-nbd', anchor: [0.85, memY - 1.25, 0.2], label: 'NBD1/NBD2 + Domínio R', colorHex: pal.strandLead, priority: 2, visibleWhen: () => Boolean(group.userData.microGroup?.visible) }
      ];
    group.userData.legend = [
      { label: 'Bicamada', colorHex: pal.polar },
      { label: isMut ? 'CFTR ΔF508' : 'CFTR WT', colorHex: isMut ? pal.danger : pal.accent },
      { label: isMut ? 'Ub / Proteassomo' : 'Íons Cl⁻', colorHex: isMut ? pal.warn : pal.success }
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0, 0, 0], radius: 11.2 },
      { label: isMut ? 'CFTR ΔF508 (RE)' : 'Poro Cl⁻', target: isMut ? [0.4, -1.1, 0] : [0, 0.2, 0], radius: 5.8 }
    ];
    updatePathology3dState(group, { peel });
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
      // Fator eRF1 em forma de L (mimetismo de tRNA) encaixado no Sítio A + peptídeo truncado (15 aa) + EJC/UPF1
      const erfCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.56, -0.30, 0.20),
        new THREE.Vector3(0.62, 0.24, 0.22),
        new THREE.Vector3(0.95, 0.62, 0.24),
        new THREE.Vector3(1.38, 0.66, 0.20)
      ]);
      const erf = new THREE.Mesh(new THREE.TubeGeometry(erfCurve, 20, 0.13, 10, false), matBank.hbVal6);
      erf.userData = { pickable: true, pickMeta: { kind: 'erf1', label: 'Fator de Liberação eRF1 (reconhece PTC UAG)', title: 'Fator eRF1 (Trp16*)', subtitle: 'Mimetismo de tRNA no Sítio A', body: 'Reconhece o códon de parada prematuro UAG no códon 16 de HBB, encerrando a tradução com apenas 15 aa.' } };
      // Peptídeo truncado curto (15 aa) saindo do túnel
      const stub = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.05, 0.95, 0.10), new THREE.Vector3(0.18, 1.48, 0.15)]), 10, 0.10, 8, false),
        matBank.chains[0]
      );
      stub.userData = { pickable: true, pickMeta: { kind: 'trunc_pep', label: 'Peptídeo Truncado (15 aa · não funcional)', title: 'β-Globina Truncada', subtitle: 'Apenas 15 de 146 aminoácidos', body: 'Peptídeo curto instável rapidamente degradado; causa deficiência grave de cadeias β (β⁰-Talassemia).' } };
      // Complexo EJC + UPF1 a jusante (>55 nt) disparando NMD
      const ejc = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.085, 10, 20), matBank.disulfide);
      ejc.position.set(2.75, -0.38, 0.14);
      ejc.rotation.y = Math.PI / 2;
      ejc.userData = { pickable: true, pickMeta: { kind: 'ejc_upf1', label: 'Complexo EJC + UPF1 (>55 nt à jusante → NMD)', title: 'EJC + UPF1 (Via NMD)', subtitle: 'Decaimento mediado por mutação sem sentido', body: 'A presença de EJC a >55 nt do PTC recruta UPF1 e degrada o RNAm defeituoso antes de acumular proteínas truncadas.' } };
      const upf1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), matBank.makeBioDomainMat(pal.warn, { roughness: 0.36, vertexColors: false, allowClip: false }));
      upf1.position.set(2.75, 0.14, 0.18);
      upf1.userData = ejc.userData;
      group.add(erf, stub, ejc, upf1);
    } else {
      // tRNA no Sítio P + cadeia β-globina nascente em α-hélice Bishop Ribbon emergindo do túnel
      const trnaP = buildTrnaLShape(THREE, matBank.chains[2], { accentMat: matBank.atpGlow, detailLevel, scale: 0.68 });
      trnaP.position.set(-0.18, 0.10, 0.16);
      group.add(trnaP);

      const pepPts = [];
      const pepStyles = [];
      const pepCol = new THREE.Color(pal.accent);
      const nPep = 22;
      for (let i = 0; i < nPep; i++) {
        const ang = i * 0.78;
        pepPts.push(new THREE.Vector3(0.08 + Math.cos(ang) * 0.28, 1.05 + i * 0.115, Math.sin(ang) * 0.28));
        pepStyles.push({ w: 0.19, h: 0.06, flat: true, color: pepCol });
      }
      const pep = new THREE.Mesh(
        buildBishopRibbonGeometry(THREE, pepPts, pepStyles, 10),
        matBank.vertexRibbon
      );
      pep.userData = { pickable: true, pickMeta: { kind: 'beta_globin', label: 'β-Globina Íntegra (146 aa · Trp16 preservado)', title: 'Cadeia β-Globina Normal', subtitle: 'Tradução completa até o códon de parada fisiológico', body: 'A tradução atravessa o códon 16 (UGG → Trp) gerando a subunidade β completa da hemoglobina A.' } };
      group.add(pep);
    }
    group.userData.annotations = isMut
      ? [
        { id: 'th-stop', anchor: [1.05, 0.92, 0.2], label: 'PTC UAG (Trp16* · eRF1)', basicLabel: 'Parada Prematura', colorHex: pal.danger, priority: 1 },
        { id: 'th-ejc', anchor: [2.75, 0.45, 0.2], label: 'EJC + UPF1 → Via NMD', basicLabel: 'Degradação RNAm', colorHex: pal.warn, priority: 1 }
      ]
      : [
        { id: 'th-wt', anchor: [0.2, 2.75, 0.2], label: 'β-Globina Íntegra (146 aa)', basicLabel: 'Proteína Completa', colorHex: pal.accent, priority: 1 }
      ];
    group.userData.legend = [
      { label: 'Ribossomo 80S', colorHex: pal.accent },
      { label: 'RNAm HBB', colorHex: pal.strandLag },
      { label: isMut ? 'eRF1 / EJC+UPF1' : 'β-Globina', colorHex: isMut ? pal.danger : pal.strandLead }
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0.4, 0.2, 0], radius: 10.8 },
      { label: isMut ? 'Sítio A (eRF1)' : 'Cadeia β-Globina', target: isMut ? [0.9, 0.2, 0.2] : [0.1, 2.0, 0.1], radius: 5.5 }
    ];
    return group;
  }

  // ── ANEMIA FALCIFORME (sickle): Tetrâmeros HbA (Estado R Oxi) / HbS (Val6→bolso) + Eritrócito 3D ──
  const effDeoxy = isMut ? Boolean(deoxy) : false; // WT HbA exibe Estado R Oxi por padrão!
  const isPolymer = isMut && effDeoxy;
  const tetGroup = new THREE.Group();
  tetGroup.position.set(-2.35, 0, 0);
  const tetOffsets = isPolymer ? [-1.35, 0, 1.35] : [-0.95, 1.05];
  const hbMeta = {
    kind: 'hb',
    label: isPolymer ? 'Fibra de Desoxi-HbS (contato Val6 → bolso hidrofóbico)' : (isMut ? 'Oxi-HbS (Estado R solúvel)' : 'Tetrâmero HbA Normal (α₂β₂ · Glu6 solúvel)'),
    title: isPolymer ? 'Polímero de Desoxi-HbS' : (isMut ? 'Oxi-HbS (Solúvel)' : 'Hemoglobina A (HbA)'),
    subtitle: isPolymer ? 'p.Glu7Val (Val6) polimeriza sem O₂' : '4 subunidades (α₂β₂) + 4 grupos Heme',
    body: isPolymer
      ? 'Na ausência de O₂ (Estado T), a Val6 hidrofóbica encaixa no bolso Phe85/Leu88 da β-globina vizinha formando fibras rígidas.'
      : 'Os 4 grupos Heme transportam O₂; na forma oxigenada (Estado R), os tetrâmeros permanecem solúveis no citosol.'
  };
  // Subunidades globulares Cryo-EM reutilizadas (α e β com fenda do bolso hidrofóbico Phe85/Leu88)
  const globDet = isBasic ? 1 : 2;
  const alphaGlobGeo = buildOrganicSurfaceGeometry(THREE, [
    { dir: [-0.6, 0.5, 0.3], r: 0.42, sharp: 1.7 },
    { dir: [0.6, -0.4, -0.3], r: 0.40, sharp: 1.7 }
  ], globDet);
  const betaGlobGeo = buildOrganicSurfaceGeometry(THREE, [
    { dir: [-0.5, 0.6, 0.2], r: 0.43, sharp: 1.7 },
    { dir: [0.6, -0.5, -0.2], r: 0.40, sharp: 1.8 },
    { dir: [0.7, 0.3, 0.6], r: 0.16, sharp: 2.6 }
  ], globDet);
  const alphaGlobMat = matBank.makeBioDomainMat(pal.accent, { roughness: 0.36, sheen: 0.46, vertexColors: true, allowClip: false });
  const betaGlobMat = matBank.makeBioDomainMat(isMut ? pal.danger : pal.strandLead, { roughness: 0.36, sheen: 0.46, vertexColors: true, allowClip: false });

  tetOffsets.forEach((ox, idx) => {
    const tet = new THREE.Group();
    tet.position.set(ox, isPolymer ? 0 : (idx === 0 ? 0.35 : -0.35), isPolymer ? 0 : (idx === 0 ? 0.35 : -0.35));
    const subPos = [[-0.44, 0.38, 0.26], [0.44, -0.38, 0.26], [0.44, 0.38, -0.26], [-0.44, -0.38, -0.26]];
    subPos.forEach((sp, si) => {
      const m = new THREE.Mesh(
        si >= 2 ? betaGlobGeo : alphaGlobGeo,
        si >= 2 ? betaGlobMat : alphaGlobMat
      );
      m.position.set(sp[0], sp[1], sp[2]);
      m.userData = { pickable: true, pickMeta: hbMeta };
      tet.add(m);
      // 4 grupos Heme por tetrâmero (1 por subunidade α/β!)
      if (!isBasic) {
        const heme = buildPorphyrinHemeGroup(THREE, matBank, { boundO2: !effDeoxy, detailLevel: 'basic' });
        heme.scale.setScalar(0.32);
        heme.position.set(sp[0] * 1.12, sp[1] * 1.12, sp[2] + (sp[2] >= 0 ? 0.28 : -0.28));
        tet.add(heme);
      }
    });
    tetGroup.add(tet);
    // Ponte de contato hidrofóbico Val6 → Phe85/Leu88 entre tetrâmeros na fibra desoxi-HbS
    if (isPolymer && idx < tetOffsets.length - 1) {
      const contact = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), matBank.atpGlow);
      contact.position.set((ox + tetOffsets[idx + 1]) * 0.5, 0.28, 0.22);
      contact.userData = { pickable: true, pickMeta: { kind: 'val6_contact', label: 'Contato Val6 → Bolso Hidrofóbico (Phe85/Leu88)', title: 'Adesão Hidrofóbica Val6', subtitle: 'Nucleação da fibra de HbS', body: 'A troca Glu6→Val6 expõe um resíduo apolar que se ancora no bolso hidrofóbico do tetrâmero adjacente.' } };
      tetGroup.add(contact);
    }
  });
  group.add(tetGroup);

  const rbc = buildErythrocyteMesh(THREE, matBank, { isSickle: isPolymer, detailLevel });
  rbc.position.set(2.55, 0, 0);
  group.add(rbc);
  group.userData.rbc = rbc;
  group.userData.microGroup = tetGroup;
  group.userData.macroGroup = rbc;

  group.userData.annotations = [
    { id: 'sk-hb', anchor: [-2.35, 0.95, 0.2], label: isPolymer ? 'Fibras Desoxi-HbS (Val6)' : (isMut ? 'HbS Oxi (Estado R Solúvel)' : 'Tetrâmeros HbA Oxi (4 Hemes)'), basicLabel: isPolymer ? 'Fibras HbS' : 'Hemoglobina Livre', colorHex: isPolymer ? pal.danger : pal.accent, priority: 1, visibleWhen: () => Boolean(group.userData.microGroup?.visible) },
    { id: 'sk-rbc', anchor: [2.55, 0.95, 0.2], label: isPolymer ? 'Hemácia em Foice' : 'Hemácia Bicôncava', colorHex: pal.danger, priority: 1 }
  ];
  group.userData.legend = [
    { label: 'Cadeias α', colorHex: pal.accent },
    { label: isMut ? 'β-Val6 (HbS)' : 'β-Glu6 (HbA)', colorHex: isMut ? pal.danger : pal.strandLead },
    { label: 'Eritrócito', colorHex: pal.danger }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 11.2 },
    { label: isPolymer ? 'Contato Val6' : 'Tetrâmero Hb', target: [-2.35, 0, 0], radius: 5.5 },
    { label: 'Hemácia', target: [2.55, 0, 0], radius: 5.2 }
  ];
  updatePathology3dState(group, { peel });
  return group;
}

export function updatePathology3dFrame(group, dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  const safeDt = Math.min(0.05, Number(dt) || 0.016);
  if (group.userData.rbc) group.userData.rbc.rotation.y += safeDt * 0.28;
  if (group.userData.clIons) {
    group.userData.clIons.forEach((ion, idx) => {
      const u = ((t * 0.45 + idx * 0.25) % 1);
      ion.position.y = -1.7 + u * 3.6;
    });
  }
  // Animação fisiológica contínua para CFTR ΔF508 (proteassomo/ubiquitina) e Talassemia (NMD/ribossomo)
  if (!group.userData.rbc && !group.userData.clIons) {
    if (group.userData.macroGroup) group.userData.macroGroup.rotation.y += safeDt * 0.32;
    if (group.userData.microGroup) group.userData.microGroup.position.y = Math.sin(t * 1.8) * 0.08;
  }
}
