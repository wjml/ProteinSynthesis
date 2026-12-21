/**
 * assets/js/beta/core/i18n_flags.js
 * Bandeiras vetoriais SVG inline (zero CDNs, nítidas em Windows/macOS/Linux/Mobile)
 * e renderizador acessível do menu de idiomas da topbar.
 */

export const FLAG_SVGS = Object.freeze({
  'pt-BR': '<svg viewBox="0 0 24 16" width="18" height="12" aria-hidden="true"><rect width="24" height="16" rx="2" fill="#009c3b"/><polygon points="12,2 21.5,8 12,14 2.5,8" fill="#ffdf00"/><circle cx="12" cy="8" r="3.2" fill="#002776"/><path d="M9.1 7.6 Q12 6.8 14.9 8.4" fill="none" stroke="#fff" stroke-width="0.7"/></svg>',
  en: '<svg viewBox="0 0 24 16" width="18" height="12" aria-hidden="true"><rect width="24" height="16" rx="2" fill="#b22234"/><path d="M0 2.4h24M0 5.4h24M0 8.4h24M0 11.4h24M0 14.2h24" stroke="#fff" stroke-width="1.3"/><rect width="10.5" height="8.6" rx="1" fill="#3c3b6e"/><circle cx="3" cy="2.6" r="0.7" fill="#fff"/><circle cx="5.5" cy="2.6" r="0.7" fill="#fff"/><circle cx="8" cy="2.6" r="0.7" fill="#fff"/><circle cx="4.2" cy="4.8" r="0.7" fill="#fff"/><circle cx="6.8" cy="4.8" r="0.7" fill="#fff"/><circle cx="3" cy="6.8" r="0.7" fill="#fff"/><circle cx="5.5" cy="6.8" r="0.7" fill="#fff"/><circle cx="8" cy="6.8" r="0.7" fill="#fff"/></svg>',
  es: '<svg viewBox="0 0 24 16" width="18" height="12" aria-hidden="true"><rect width="24" height="16" rx="2" fill="#aa151b"/><rect y="4" width="24" height="8" fill="#f1bf00"/><rect x="5.5" y="6" width="3" height="4" rx="0.8" fill="#aa151b"/></svg>',
  fr: '<svg viewBox="0 0 24 16" width="18" height="12" aria-hidden="true"><rect width="24" height="16" rx="2" fill="#fff"/><rect width="8" height="16" rx="1" fill="#0055a4"/><rect x="16" width="8" height="16" rx="1" fill="#ef4135"/></svg>',
  it: '<svg viewBox="0 0 24 16" width="18" height="12" aria-hidden="true"><rect width="24" height="16" rx="2" fill="#fff"/><rect width="8" height="16" rx="1" fill="#009246"/><rect x="16" width="8" height="16" rx="1" fill="#ce2b37"/></svg>',
  de: '<svg viewBox="0 0 24 16" width="18" height="12" aria-hidden="true"><rect width="24" height="16" rx="2" fill="#ffce00"/><rect width="24" height="5.3" rx="1" fill="#111"/><rect y="5.3" width="24" height="5.4" fill="#dd0000"/></svg>',
  ru: '<svg viewBox="0 0 24 16" width="18" height="12" aria-hidden="true"><rect width="24" height="16" rx="2" fill="#d52b1e"/><rect width="24" height="5.3" rx="1" fill="#fff"/><rect y="5.3" width="24" height="5.4" fill="#0039a6"/></svg>',
  ar: '<svg viewBox="0 0 24 16" width="18" height="12" aria-hidden="true"><rect width="24" height="16" rx="2" fill="#006c35"/><path d="M5 6.4 Q12 4.6 19 6.4 M6.5 9.2 H17.5" stroke="#fff" stroke-width="1.3" stroke-linecap="round" fill="none"/><path d="M7 12 H17" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/></svg>',
  hi: '<svg viewBox="0 0 24 16" width="18" height="12" aria-hidden="true"><rect width="24" height="16" rx="2" fill="#fff"/><rect width="24" height="5.3" rx="1" fill="#ff9933"/><rect y="10.7" width="24" height="5.3" rx="1" fill="#138808"/><circle cx="12" cy="8" r="2.1" fill="none" stroke="#000080" stroke-width="0.9"/><circle cx="12" cy="8" r="0.6" fill="#000080"/></svg>',
  ja: '<svg viewBox="0 0 24 16" width="18" height="12" aria-hidden="true"><rect width="24" height="16" rx="2" fill="#fff" stroke="#d6d3d1" stroke-width="0.6"/><circle cx="12" cy="8" r="4.2" fill="#bc002d"/></svg>',
  'zh-CN': '<svg viewBox="0 0 24 16" width="18" height="12" aria-hidden="true"><rect width="24" height="16" rx="2" fill="#de2910"/><polygon points="5.2,2.5 5.9,4.6 8.1,4.6 6.3,5.9 7,8 5.2,6.7 3.4,8 4.1,5.9 2.3,4.6 4.5,4.6" fill="#ffde00"/><circle cx="9.6" cy="2.6" r="0.7" fill="#ffde00"/><circle cx="10.8" cy="4.4" r="0.7" fill="#ffde00"/><circle cx="10.8" cy="6.5" r="0.7" fill="#ffde00"/><circle cx="9.6" cy="8.2" r="0.7" fill="#ffde00"/></svg>',
  ko: '<svg viewBox="0 0 24 16" width="18" height="12" aria-hidden="true"><rect width="24" height="16" rx="2" fill="#fff" stroke="#d6d3d1" stroke-width="0.6"/><circle cx="12" cy="8" r="3.6" fill="#cd2e3a"/><path d="M8.4 8 A3.6 3.6 0 0 0 15.6 8 A1.8 1.8 0 0 0 12 8 A1.8 1.8 0 0 1 8.4 8 Z" fill="#0047a0"/><path d="M4 3.5l2.2 2M19.8 3.5l-2.2 2M4 12.5l2.2-2M19.8 12.5l-2.2-2" stroke="#111" stroke-width="1.2" stroke-linecap="round"/></svg>'
});

export function getFlagSvg(code = 'pt-BR') {
  return FLAG_SVGS[code] || FLAG_SVGS['pt-BR'];
}

export function renderLanguageMenu(menuEl, { langs = [], currentLang = 'pt-BR', onPick } = {}) {
  if (!menuEl) return;
  menuEl.textContent = '';
  const items = [];
  for (const lang of langs) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'lang-menu-item';
    item.setAttribute('role', 'menuitemradio');
    item.setAttribute('aria-checked', String(lang.code === currentLang));
    item.dataset.langCode = lang.code;
    const flagSpan = document.createElement('span');
    flagSpan.className = 'lang-flag-slot';
    flagSpan.setAttribute('aria-hidden', 'true');
    flagSpan.innerHTML = getFlagSvg(lang.code);
    const nameSpan = document.createElement('span');
    nameSpan.className = 'lang-menu-name';
    nameSpan.textContent = lang.nativeName;
    const codeSpan = document.createElement('span');
    codeSpan.className = 'lang-menu-code mono';
    codeSpan.textContent = lang.short;
    item.append(flagSpan, nameSpan, codeSpan);
    item.addEventListener('click', () => onPick?.(lang.code));
    menuEl.appendChild(item);
    items.push(item);
  }
  menuEl.onkeydown = (e) => {
    const idx = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(idx + 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus();
    }
  };
}
