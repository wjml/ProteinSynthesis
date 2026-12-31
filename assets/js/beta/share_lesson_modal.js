/**
 * assets/js/beta/share_lesson_modal.js
 * Modal lazy "Aula Pronta (Link & QR)" para professores (v193):
 * gera link direto + QR Code SVG vetorial escaneável abrindo cena, mutação,
 * camada cognitiva, idioma (12 opções), modo POE e visualização 2D/3D escolhidos.
 */

import { buildShareActivityUrl } from './core/router.js';
import { renderQrCodeSvg } from './qrcode_svg.js';
import { getLang, translateElementIfNeeded } from './core/i18n.js';
import { getPref } from './store.js';

const LANG_OPTIONS = [
  ['pt-BR', 'Português (Brasil)'],
  ['en', 'English'],
  ['es', 'Español'],
  ['fr', 'Français'],
  ['de', 'Deutsch'],
  ['it', 'Italiano'],
  ['ja', '日本語'],
  ['ko', '한국어'],
  ['zh-CN', '简体中文'],
  ['ru', 'Русский'],
  ['hi', 'हिन्दी'],
  ['ar', 'العربية (RTL)']
];

const SCENE_OPTIONS = [
  ['workbench:molecular:', 'Bancada Molecular'],
  ['workbench:dogma:', 'Dogma Central'],
  ['workbench:molecular:replication', 'Estúdio: Replicação'],
  ['workbench:molecular:transcription', 'Estúdio: Transcrição'],
  ['workbench:molecular:ribosome', 'Estúdio: Tradução'],
  ['workbench:molecular:structure', 'Estúdio: Estrutura 1ª–4ª'],
  ['workbench:crispr:', 'CRISPR-Cas9 / Cas12a'],
  ['atlas::dna', 'Atlas Vivo: DNA 3D']
];

let dialogEl = null;

function ensureShareDialog() {
  if (dialogEl && dialogEl.isConnected) return dialogEl;
  const dlg = document.createElement('dialog');
  dlg.id = 'share-lesson-dialog';
  dlg.className = 'beta-dialog share-lesson-dialog';
  dlg.setAttribute('aria-labelledby', 'share-lesson-title');

  const sceneOptsHtml = SCENE_OPTIONS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  const langOptsHtml = LANG_OPTIONS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');

  dlg.innerHTML = [
    '<div class="dlg-head">',
    '  <div>',
    '    <div class="card-kicker">Compartilhamento Docente</div>',
    '    <h3 class="u-m-0" id="share-lesson-title"><i class="fas fa-link" aria-hidden="true"></i> Aula Pronta (Link &amp; QR)</h3>',
    '  </div>',
    '  <button type="button" class="beta-btn-mini" id="share-lesson-close" aria-label="Fechar">✕</button>',
    '</div>',
    '<div class="dlg-body share-lesson-body">',
    '  <p class="muted-text u-mt-0 u-mb-8">Gerar link e QR Code para projetar ou enviar aos alunos</p>',
    '  <div class="share-lesson-grid">',
    '    <div class="share-lesson-fields">',
    '      <label class="studio-side-select-label"><span>Cena / Módulo</span><select id="sl-scene">' + sceneOptsHtml + '</select></label>',
    '      <label class="studio-side-select-label"><span>Mutação / Caso</span><select id="sl-mut"><option value="">Sequência atual</option><option value="sickle">HbA/HbS (Anemia Falciforme)</option><option value="cftr">CFTR ΔF508 (Fibrose Cística)</option><option value="thalassemia">β-Talassemia (STOP / NMD)</option></select></label>',
    '      <label class="studio-side-select-label"><span>Camada Cognitiva</span><select id="sl-layer"><option value="basic">Básico</option><option value="intermediate">Intermediário</option><option value="advanced">Avançado</option></select></label>',
    '      <label class="studio-side-select-label"><span>Idioma</span><select id="sl-lang">' + langOptsHtml + '</select></label>',
    '      <label class="studio-side-select-label"><span>Modo POE</span><select id="sl-poe"><option value="on">Ativo (POE)</option><option value="off">Desativado</option></select></label>',
    '      <label class="studio-side-select-label"><span>Visualização</span><select id="sl-vm"><option value="2d">2D</option><option value="both">2D + 3D</option><option value="3d">3D</option></select></label>',
    '    </div>',
    '    <div class="share-lesson-preview">',
    '      <div class="share-lesson-qr-box" id="sl-qr-host"></div>',
    '      <label class="studio-side-select-label u-mt-8"><span>Link gerado</span><input type="text" id="sl-url-input" class="mono" readonly aria-label="Link gerado da Aula Pronta"></label>',
    '      <div class="wb-actions u-mt-8">',
    '        <button type="button" class="beta-btn-primary" id="sl-copy-btn"><i class="fas fa-link" aria-hidden="true"></i> Copiar Link</button>',
    '        <button type="button" class="beta-btn-secondary" id="sl-dl-qr-btn"><i class="fas fa-download" aria-hidden="true"></i> Baixar QR (SVG)</button>',
    '      </div>',
    '    </div>',
    '  </div>',
    '</div>'
  ].join('');

  document.body.appendChild(dlg);
  dlg.querySelector('#share-lesson-close')?.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  window.addEventListener('ps:lang-changed', () => {
    if (dlg.isConnected) translateElementIfNeeded(dlg);
  });
  dialogEl = dlg;
  return dlg;
}

export function openShareLessonModal({
  router = null,
  state = null,
  refs = null,
  showBetaToast = null,
  copyTextSafe = null,
  downloadBlob = null
} = {}) {
  if (typeof document === 'undefined') return null;
  const dlg = ensureShareDialog();
  const sceneSel = dlg.querySelector('#sl-scene');
  const mutSel = dlg.querySelector('#sl-mut');
  const layerSel = dlg.querySelector('#sl-layer');
  const langSel = dlg.querySelector('#sl-lang');
  const poeSel = dlg.querySelector('#sl-poe');
  const vmSel = dlg.querySelector('#sl-vm');
  const qrHost = dlg.querySelector('#sl-qr-host');
  const urlInp = dlg.querySelector('#sl-url-input');
  const copyBtn = dlg.querySelector('#sl-copy-btn');
  const dlBtn = dlg.querySelector('#sl-dl-qr-btn');

  // Inicializa com o contexto atual do professor
  const curMode = router?.getActiveMode?.() || document.body?.getAttribute('data-active-mode') || 'workbench';
  const curLab = document.getElementById('view-workbench')?.dataset?.activeLab || router?.getActiveLab?.() || 'molecular';
  const curLayer = document.body?.getAttribute('data-layer') || 'intermediate';
  const curLang = getLang?.() || document.documentElement?.lang || 'pt-BR';
  const curPoe = getPref('proteinSynthesis.poeMode', 'on') === 'off' ? 'off' : 'on';
  const curVm = getPref('proteinSynthesis.viewMode3d', '2d');

  if (sceneSel) {
    const candidate = curMode === 'atlas' ? 'atlas::dna' : `workbench:${curLab}:`;
    const hasOpt = [...sceneSel.options].some((o) => o.value === candidate);
    sceneSel.value = hasOpt ? candidate : 'workbench:molecular:';
  }
  if (mutSel) {
    const refId = state?.activeRef?.id || '';
    mutSel.value = /^(sickle|cftr|thalassemia)$/.test(refId) ? refId : '';
  }
  if (layerSel) layerSel.value = ['basic', 'intermediate', 'advanced'].includes(curLayer) ? curLayer : 'intermediate';
  if (langSel) langSel.value = [...langSel.options].some((o) => o.value === curLang) ? curLang : 'pt-BR';
  if (poeSel) poeSel.value = curPoe;
  if (vmSel) vmSel.value = ['2d', 'both', '3d'].includes(curVm) ? curVm : '2d';

  let lastUrl = '';
  let lastSvg = null;

  const updatePreview = () => {
    const [mode, lab, studioOrCh] = String(sceneSel?.value || 'workbench:molecular:').split(':');
    const isAtlas = mode === 'atlas';
    const mutVal = mutSel?.value || '';
    const seqVal = !mutVal && !isAtlas ? (state?.currentAnalysis?.dna || document.getElementById('wb-dna-input')?.value || '').slice(0, 120) : '';
    lastUrl = buildShareActivityUrl({
      mode: isAtlas ? 'atlas' : 'workbench',
      lab: isAtlas ? '' : (lab || 'molecular'),
      chapter: isAtlas ? (studioOrCh || refs?.atlasStudioApi?.getCurrentChapter?.() || 'dna') : '',
      studio: isAtlas ? '' : (studioOrCh || ''),
      mut: isAtlas ? '' : mutVal,
      seq: seqVal,
      layer: layerSel?.value || 'intermediate',
      lang: langSel?.value || 'pt-BR',
      poe: poeSel?.value || 'on',
      vm: vmSel?.value || '2d'
    });
    if (urlInp) urlInp.value = lastUrl;
    if (qrHost) {
      qrHost.textContent = '';
      lastSvg = renderQrCodeSvg(lastUrl, { px: 164, quiet: 4, ecc: 'M', ariaLabel: 'QR Code da Aula Pronta' });
      qrHost.appendChild(lastSvg);
    }
  };

  [sceneSel, mutSel, layerSel, langSel, poeSel, vmSel].forEach((el) => {
    if (el) el.onchange = updatePreview;
  });

  if (copyBtn) {
    copyBtn.onclick = async () => {
      if (!lastUrl) updatePreview();
      if (copyTextSafe) await copyTextSafe(lastUrl, copyBtn);
      else try { await navigator.clipboard?.writeText(lastUrl); } catch {}
      showBetaToast?.('Link da atividade copiado! Cole no Classroom, Moodle ou WhatsApp.', 'fa-link');
    };
  }
  if (dlBtn) {
    dlBtn.onclick = () => {
      if (!lastSvg) updatePreview();
      if (!lastSvg || !downloadBlob) return;
      const xml = new XMLSerializer().serializeToString(lastSvg);
      downloadBlob(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }), 'aula-pronta-qr-proteinsynthesis.svg');
    };
  }

  updatePreview();
  translateElementIfNeeded(dlg);
  if (!dlg.open) dlg.showModal();
  return { dialog: dlg, getUrl: () => lastUrl, updatePreview };
}
