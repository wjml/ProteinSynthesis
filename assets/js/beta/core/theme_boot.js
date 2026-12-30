/**
 * assets/js/beta/core/theme_boot.js
 * Script síncrono mínimo (CSP 'self', sem imports) carregado no início do <body>
 * para aplicar tema, família visual, camada e acessibilidade antes do primeiro paint (0 FOUC).
 */
(function bootThemeEarly() {
  try {
    var body = document.body;
    if (!body) return;
    var ls = window.localStorage;
    var get = function (k, fb) {
      try { var v = ls.getItem(k); return v === null ? fb : v; } catch { return fb; }
    };
    var VALID_FAM = { bioatelie: 1, clinical: 1, obsidian: 1, nord: 1, forest: 1, solarized: 1 };
    var fam = get('proteinSynthesis.themeFamily', 'bioatelie');
    if (!VALID_FAM[fam]) fam = 'bioatelie';
    body.setAttribute('data-theme-family', fam);

    var savedTheme = get('proteinSynthesis.theme', '');
    var isDark = savedTheme ? savedTheme === 'dark' : Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    body.classList.toggle('dark-theme', isDark);

    var cbSafe = get('proteinSynthesis.cbSafe', '0') === '1';
    if (cbSafe) body.classList.add('cb-safe');

    var fontScale = get('proteinSynthesis.fontScale', 'normal');
    if (fontScale === 'compact') body.classList.add('font-scale-compact');
    else if (fontScale === 'large') body.classList.add('font-scale-large');

    if (get('proteinSynthesis.reduceMotion', '0') === '1') body.classList.add('reduce-motion');
    if (get('proteinSynthesis.readingComfort', '0') === '1') body.classList.add('reading-comfort');
    if (get('proteinSynthesis.projectorMode', '0') === '1') body.classList.add('projector-mode');

    var params = new URLSearchParams(window.location.search);
    if (params.get('embed') === '1' || window.location.pathname === '/embed') body.classList.add('embed-mode');

    var urlLayer = params.get('layer');
    var layer = (urlLayer === 'basic' || urlLayer === 'intermediate' || urlLayer === 'advanced')
      ? urlLayer
      : get('proteinSynthesis.betaLayer', 'intermediate');
    if (layer === 'basic' || layer === 'intermediate' || layer === 'advanced') {
      body.setAttribute('data-layer', layer);
    }

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#0b1220' : '#0f766e');
  } catch { /* ignore storage errors */ }
})();
