/**
 * src/admin/admin.js
 * Controlador do Painel Administrativo Privado (/admin):
 * - Autenticação via cookie HttpOnly + CSRF (v133)
 * - Telemetria First-Party LGPD: KPIs, série diária SVG, funil SVG, rankings e turmas
 * - Exportação CSV/JSON e controle do Modo Offline Autorizado (Admin-only PWA)
 */

const OFFLINE_TOKEN_KEY = 'proteinSynthesis.adminOfflineToken';
const OFFLINE_EXP_KEY = 'proteinSynthesis.adminOfflineExpiresAt';
const THEME_KEY = 'proteinSynthesis.adminTheme';
const SVG_NS = 'http://www.w3.org/2000/svg';

const $ = (id) => document.getElementById(id);
let csrfToken = '';
let toastTimer = null;

function showToast(msg) {
  const el = $('admin-toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('pt-BR');
}

function fmtDuration(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${String(rem).padStart(2, '0')}s`;
}

function readOfflineToken() {
  try {
    return localStorage.getItem(OFFLINE_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

function saveOfflineToken(token, exp) {
  try {
    if (token) {
      localStorage.setItem(OFFLINE_TOKEN_KEY, token);
      localStorage.setItem(OFFLINE_EXP_KEY, String(exp || 0));
    } else {
      localStorage.removeItem(OFFLINE_TOKEN_KEY);
      localStorage.removeItem(OFFLINE_EXP_KEY);
    }
  } catch { /* ignore */ }
}

async function postSwOfflineAuth(payload) {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    (reg.active || navigator.serviceWorker.controller)?.postMessage({ type: 'SET_OFFLINE_AUTH', ...payload });
  } catch { /* ignore */ }
}

function svgEl(tag, attrs = {}, text = '') {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  if (text) el.textContent = text;
  return el;
}

function renderKpis(kpis) {
  const grid = $('admin-kpi-grid');
  if (!grid) return;
  grid.textContent = '';
  const items = [
    ['Visitantes Únicos', fmtNum(kpis.uniqueVisitors)],
    ['Sessões Ativas', fmtNum(kpis.totalSessions)],
    ['Eventos Coletados', fmtNum(kpis.totalEvents)],
    ['Tempo Ativo Médio', fmtDuration(kpis.avgActiveSec)],
    ['Turmas Ativas', fmtNum(kpis.activeClasses)],
    ['Erros de Runtime', fmtNum(kpis.runtimeErrors)]
  ];
  for (const [label, val] of items) {
    const card = document.createElement('div');
    card.className = 'adm-kpi';
    const l = document.createElement('div');
    l.className = 'adm-kpi-lbl';
    l.textContent = label;
    const v = document.createElement('div');
    v.className = 'adm-kpi-val';
    v.textContent = val;
    card.append(l, v);
    grid.appendChild(card);
  }
}

function renderDailyChart(series = []) {
  const host = $('admin-daily-chart');
  if (!host) return;
  host.textContent = '';
  const svg = svgEl('svg', { viewBox: '0 0 640 210', role: 'img', 'aria-label': 'Gráfico diário de visitantes únicos' });
  if (!series.length) {
    svg.appendChild(svgEl('text', { x: 320, y: 110, 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 13 }, 'Nenhum evento registrado neste período/filtro.'));
    host.appendChild(svg);
    return;
  }

  const maxV = Math.max(1, ...series.map((d) => d.visitors));
  const padL = 42, padR = 16, padT = 18, padB = 34;
  const plotW = 640 - padL - padR;
  const plotH = 210 - padT - padB;
  const step = plotW / series.length;
  const barW = Math.max(6, Math.min(34, step * 0.68));

  for (let i = 0; i <= 4; i++) {
    const y = padT + (plotH * i) / 4;
    const val = Math.round(maxV * (1 - i / 4));
    svg.appendChild(svgEl('line', { x1: padL, y1: y, x2: 640 - padR, y2: y, stroke: 'var(--border)', 'stroke-dasharray': '3 3' }));
    svg.appendChild(svgEl('text', { x: padL - 6, y: y + 4, 'text-anchor': 'end', fill: 'var(--muted)', 'font-size': 10 }, String(val)));
  }

  series.forEach((d, idx) => {
    const h = Math.max(2, (d.visitors / maxV) * plotH);
    const x = padL + idx * step + (step - barW) / 2;
    const y = padT + plotH - h;
    const g = svgEl('g');
    const rect = svgEl('rect', { x: x.toFixed(1), y: y.toFixed(1), width: barW.toFixed(1), height: h.toFixed(1), rx: 3, fill: 'var(--accent)' });
    rect.appendChild(svgEl('title', {}, `${d.day}: ${d.visitors} visitantes · ${d.sessions} sessões · ${d.events} eventos`));
    g.appendChild(rect);
    if (series.length <= 14 || idx % Math.ceil(series.length / 8) === 0 || idx === series.length - 1) {
      g.appendChild(svgEl('text', { x: (x + barW / 2).toFixed(1), y: 200, 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 9.5 }, d.day.slice(5)));
    }
    svg.appendChild(g);
  });

  host.appendChild(svg);
}

function renderFunnelChart(funnel = {}) {
  const host = $('admin-funnel-chart');
  if (!host) return;
  host.textContent = '';
  const steps = [
    ['Acesso Inicial', funnel.landed || 0],
    ['Bancada Molecular', funnel.engagedWorkbench || 0],
    ['Estúdios 3D', funnel.openedStudio || 0],
    ['Atlas Vivo', funnel.visitedAtlas || 0],
    ['Avaliação / Quiz', funnel.triedEval || 0],
    ['Exportações', funnel.completedExport || 0]
  ];
  const base = Math.max(1, steps[0][1]);
  const svg = svgEl('svg', { viewBox: '0 0 560 220', role: 'img', 'aria-label': 'Funil de engajamento pedagógico' });

  steps.forEach(([label, count], idx) => {
    const y = 16 + idx * 33;
    const pct = steps[0][1] > 0 ? Math.round((count / base) * 100) : 0;
    const barW = Math.max(4, (count / base) * 300);
    svg.appendChild(svgEl('text', { x: 138, y: y + 16, 'text-anchor': 'end', fill: 'var(--fg)', 'font-size': 11.5, 'font-weight': 600 }, label));
    svg.appendChild(svgEl('rect', { x: 148, y: y + 4, width: 300, height: 18, rx: 4, fill: 'var(--surface-alt)' }));
    svg.appendChild(svgEl('rect', { x: 148, y: y + 4, width: barW.toFixed(1), height: 18, rx: 4, fill: 'var(--accent)' }));
    svg.appendChild(svgEl('text', { x: 458, y: y + 17, fill: 'var(--muted)', 'font-size': 11 }, `${fmtNum(count)} (${pct}%)`));
  });

  host.appendChild(svg);
}

function renderRankList(hostId, items = [], suffixFn = null) {
  const host = $(hostId);
  if (!host) return;
  host.textContent = '';
  if (!items.length) {
    const p = document.createElement('p');
    p.className = 'adm-muted';
    p.textContent = 'Sem dados no período selecionado.';
    host.appendChild(p);
    return;
  }
  const max = Math.max(1, ...items.map((i) => i.count || 0));
  for (const item of items) {
    const row = document.createElement('div');
    row.className = 'adm-rank-row';
    const head = document.createElement('div');
    head.className = 'adm-rank-head';
    const k = document.createElement('span');
    k.className = 'adm-rank-key';
    k.textContent = item.key;
    const v = document.createElement('span');
    v.className = 'adm-rank-val';
    v.textContent = suffixFn ? suffixFn(item) : fmtNum(item.count);
    head.append(k, v);

    const track = document.createElement('div');
    track.className = 'adm-bar-track';
    const fill = document.createElement('div');
    fill.className = 'adm-bar-fill';
    fill.style.width = `${Math.max(4, Math.round((item.count / max) * 100))}%`;
    track.appendChild(fill);

    row.append(head, track);
    host.appendChild(row);
  }
}

function renderClassTable(classes = [], onSelectClass) {
  const host = $('admin-rank-classes');
  const dl = $('admin-turma-list');
  if (dl) {
    dl.textContent = '';
    for (const c of classes) {
      const opt = document.createElement('option');
      opt.value = c.key;
      dl.appendChild(opt);
    }
  }
  if (!host) return;
  host.textContent = '';
  if (!classes.length) {
    const p = document.createElement('p');
    p.className = 'adm-muted';
    p.textContent = 'Nenhuma turma (?turma=) registrada neste período.';
    host.appendChild(p);
    return;
  }
  const table = document.createElement('table');
  table.className = 'adm-class-table';
  const thead = document.createElement('thead');
  const hr = document.createElement('tr');
  for (const h of ['Turma', 'Visitantes', 'Sessões', 'Eventos']) {
    const th = document.createElement('th');
    th.textContent = h;
    hr.appendChild(th);
  }
  thead.appendChild(hr);
  const tbody = document.createElement('tbody');
  for (const c of classes) {
    const tr = document.createElement('tr');
    const tdKey = document.createElement('td');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'adm-class-btn';
    btn.textContent = c.key;
    btn.addEventListener('click', () => onSelectClass(c.key));
    tdKey.appendChild(btn);

    const tdV = document.createElement('td');
    tdV.textContent = fmtNum(c.visitors);
    const tdS = document.createElement('td');
    tdS.textContent = fmtNum(c.sessions);
    const tdE = document.createElement('td');
    tdE.textContent = fmtNum(c.events);
    tr.append(tdKey, tdV, tdS, tdE);
    tbody.appendChild(tr);
  }
  table.append(thead, tbody);
  host.appendChild(table);
}

function updateExportLinks(days, turma) {
  const params = new URLSearchParams({ days: String(days) });
  if (turma) params.set('turma', turma);
  const csvBtn = $('admin-export-csv-btn');
  const jsonBtn = $('admin-export-json-btn');
  if (csvBtn) csvBtn.href = `/api/v1/admin/telemetry/export?format=csv&${params.toString()}`;
  if (jsonBtn) jsonBtn.href = `/api/v1/admin/telemetry/export?format=json&${params.toString()}`;
}

async function loadDashboard() {
  const days = $('admin-days-select')?.value || '30';
  const turma = ($('admin-turma-input')?.value || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  updateExportLinks(days, turma);

  const qs = new URLSearchParams({ days });
  if (turma) qs.set('turma', turma);

  const [sumRes, readyRes, offRes] = await Promise.all([
    fetch(`/api/v1/admin/telemetry/summary?${qs.toString()}`, { credentials: 'same-origin' }),
    fetch('/api/v1/admin/diagnostics', { credentials: 'same-origin' }),
    fetch('/api/v1/offline/status', {
      headers: readOfflineToken() ? { 'X-PS-Offline-Token': readOfflineToken() } : {},
      credentials: 'same-origin'
    })
  ]);

  if (sumRes.status === 401) {
    showLoginView();
    return;
  }

  const summary = await sumRes.json();
  renderKpis(summary.kpis || {});
  renderDailyChart(summary.dailySeries || []);
  renderFunnelChart(summary.funnel || {});
  renderRankList('admin-rank-modes', summary.byMode || [], (i) => `${fmtNum(i.count)} · ${fmtDuration(i.activeSec)}`);
  renderRankList('admin-rank-labs', summary.byLab || []);
  renderRankList('admin-rank-studios', summary.byStudio || []);
  renderRankList('admin-rank-atlas', summary.byAtlasChapter || []);
  renderRankList('admin-rank-layers', [
    ...(summary.byLayer || []).map((x) => ({ key: `Camada: ${x.key}`, count: x.count })),
    ...(summary.byDevice || []).map((x) => ({ key: `Dispositivo: ${x.key}`, count: x.count }))
  ]);
  renderClassTable(summary.byClassCode || [], (code) => {
    const inp = $('admin-turma-input');
    if (inp) inp.value = code;
    loadDashboard();
  });

  if (readyRes.ok) {
    const ready = await readyRes.json();
    const pills = $('admin-env-pills');
    if (pills) {
      pills.textContent = '';
      for (const txt of [
        `driver:${ready.config?.telemetryDriver || summary.driver || 'sqlite'}`,
        ready.servingDist ? 'dist:prod' : 'dev',
        `workers:${ready.config?.webConcurrency || 1}`
      ]) {
        const span = document.createElement('span');
        span.className = 'adm-pill';
        span.textContent = txt;
        pills.appendChild(span);
      }
    }
    const rBox = $('admin-ready-summary');
    if (rBox) {
      rBox.textContent = `Status: ${ready.status} · Serving dist: ${ready.servingDist ? 'sim' : 'não'} · Fila Worker Analyze: ${ready.worker?.queued ?? 0} · Driver Telemetria: ${ready.config?.telemetryDriver || summary.driver}`;
    }
  }

  if (offRes.ok) {
    const off = await offRes.json();
    const st = $('admin-offline-status');
    if (st) {
      st.textContent = off.authorized
        ? `Autorizado neste dispositivo até ${new Date(off.expiresAt).toLocaleDateString('pt-BR')} (cache 100% offline ativo).`
        : 'Modo Offline 100% desativado neste dispositivo (visitantes comuns operam apenas online).';
    }
  }
}

function showLoginView(message = '') {
  $('admin-login-view').hidden = false;
  $('admin-dashboard-view').hidden = true;
  $('admin-logout-btn').hidden = true;
  if (message) {
    const err = $('admin-login-error');
    err.textContent = message;
    err.hidden = false;
  }
}

function showDashboardView() {
  $('admin-login-view').hidden = true;
  $('admin-dashboard-view').hidden = false;
  $('admin-logout-btn').hidden = false;
  $('admin-login-error').hidden = true;
}

async function initAdmin() {
  // Tema claro/escuro persistido
  const applyTheme = (dark) => {
    document.body.classList.toggle('dark', dark);
    const btn = $('admin-theme-btn');
    if (btn) {
      btn.setAttribute('aria-pressed', String(dark));
      btn.textContent = dark ? 'Tema Claro' : 'Tema Escuro';
    }
    try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch { /* ignore */ }
  };
  applyTheme(localStorage.getItem(THEME_KEY) === 'dark');
  $('admin-theme-btn')?.addEventListener('click', () => applyTheme(!document.body.classList.contains('dark')));

  const meRes = await fetch('/api/v1/admin/me', {
    headers: readOfflineToken() ? { 'X-PS-Offline-Token': readOfflineToken() } : {},
    credentials: 'same-origin'
  });
  const me = await meRes.json();

  if (!me.configured) {
    $('admin-setup-msg').textContent = 'Admin não configurado neste servidor. Execute "npm run admin:hash" e defina ADMIN_PASSWORD_HASH no .env.';
    $('admin-login-form').hidden = true;
    showLoginView();
  } else if (me.authenticated) {
    csrfToken = me.csrfToken || '';
    showDashboardView();
    await loadDashboard();
  } else {
    showLoginView();
  }

  $('admin-login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pwd = $('admin-pwd')?.value || '';
    const errEl = $('admin-login-error');
    errEl.hidden = true;
    try {
      const res = await fetch('/api/v1/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ password: pwd })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Falha ao autenticar.');
      csrfToken = data.csrfToken || '';
      $('admin-pwd').value = '';
      showDashboardView();
      await loadDashboard();
      showToast('Sessão administrativa iniciada.');
    } catch (err) {
      errEl.textContent = err?.message || 'Credenciais inválidas.';
      errEl.hidden = false;
    }
  });

  $('admin-logout-btn')?.addEventListener('click', async () => {
    await fetch('/api/v1/admin/logout', {
      method: 'POST',
      headers: { 'X-PS-CSRF': csrfToken },
      credentials: 'same-origin'
    });
    csrfToken = '';
    showLoginView();
    showToast('Sessão encerrada.');
  });

  $('admin-refresh-btn')?.addEventListener('click', () => loadDashboard());
  $('admin-days-select')?.addEventListener('change', () => loadDashboard());
  $('admin-turma-input')?.addEventListener('change', () => loadDashboard());

  $('admin-offline-enable-btn')?.addEventListener('click', async () => {
    const res = await fetch('/api/v1/admin/offline/authorize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-PS-CSRF': csrfToken },
      credentials: 'same-origin'
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { showToast(data.error || 'Erro ao autorizar offline.'); return; }
    saveOfflineToken(data.offlineToken, data.expiresAt);
    await postSwOfflineAuth({ authorized: true, offlineToken: data.offlineToken, expiresAt: data.expiresAt, jti: data.jti });
    await loadDashboard();
    showToast('Modo Offline 100% autorizado neste dispositivo.');
  });

  $('admin-offline-revoke-btn')?.addEventListener('click', async () => {
    const res = await fetch('/api/v1/admin/offline/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-PS-CSRF': csrfToken },
      credentials: 'same-origin',
      body: JSON.stringify({})
    });
    if (!res.ok) { showToast('Erro ao revogar tokens offline.'); return; }
    saveOfflineToken('', 0);
    await postSwOfflineAuth({ authorized: false });
    await loadDashboard();
    showToast('Todos os tokens offline foram revogados.');
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initAdmin().catch(() => showLoginView('Não foi possível conectar ao servidor.'));
});
