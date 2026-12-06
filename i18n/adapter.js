/* Lyra i18n adapter — a thin layer over official i18next.
 *
 * Translation logic (t, interpolation, plurals, fallback chain, lazy
 * loading) ALL belongs to i18next + its official plugins. This file only:
 *   - initialises i18next (detector + http-backend, or preloaded
 *     window.LYRA_I18N_RESOURCES when present, e.g. preview.html)
 *   - scans [data-i18n] / [data-i18n-attr] / [data-i18n-html] markers
 *   - observes the DOM so API-rendered cards translate automatically
 *   - sets <html lang/dir> on switch (RTL: ar, fa, ur, arz, apc, apd)
 *   - builds the 41-language switcher (search + region groups)
 *   - exposes the window.I18N shim the page scripts already use
 *     (t / setLang / apply / current / onChange / addLocales / LANGS)
 *
 * No custom plural, fallback or interpolation logic lives here.
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'lyra-lang';
  var FALLBACK = 'en';
  var RTL = { ar: true, fa: true, ur: true, arz: true, apc: true, apd: true };

  /* 41 languages, grouped by region for the switcher menu.
   * name = the language's own name; en = its English name (searchable). */
  var LANGS = [
    { code: 'zh-CN', name: '简体中文', en: 'Chinese (Simplified)', region: 'East Asia' },
    { code: 'zh-TW', name: '繁體中文', en: 'Chinese (Traditional)', region: 'East Asia' },
    { code: 'ja', name: '日本語', en: 'Japanese', region: 'East Asia' },
    { code: 'ko', name: '한국어', en: 'Korean', region: 'East Asia' },
    { code: 'yue', name: '粵語', en: 'Cantonese', region: 'East Asia' },
    { code: 'wuu', name: '吴语', en: 'Wu Chinese', region: 'East Asia' },
    { code: 'hi', name: 'हिन्दी', en: 'Hindi', region: 'South Asia' },
    { code: 'bn', name: 'বাংলা', en: 'Bengali', region: 'South Asia' },
    { code: 'ur', name: 'اردو', en: 'Urdu', region: 'South Asia' },
    { code: 'mr', name: 'मराठी', en: 'Marathi', region: 'South Asia' },
    { code: 'te', name: 'తెలుగు', en: 'Telugu', region: 'South Asia' },
    { code: 'ta', name: 'தமிழ்', en: 'Tamil', region: 'South Asia' },
    { code: 'gu', name: 'ગુજરાતી', en: 'Gujarati', region: 'South Asia' },
    { code: 'kn', name: 'ಕನ್ನಡ', en: 'Kannada', region: 'South Asia' },
    { code: 'pnb', name: 'پنجابی', en: 'Western Punjabi', region: 'South Asia' },
    { code: 'bho', name: 'भोजपुरी', en: 'Bhojpuri', region: 'South Asia' },
    { code: 'vi', name: 'Tiếng Việt', en: 'Vietnamese', region: 'Southeast Asia' },
    { code: 'id', name: 'Bahasa Indonesia', en: 'Indonesian', region: 'Southeast Asia' },
    { code: 'th', name: 'ไทย', en: 'Thai', region: 'Southeast Asia' },
    { code: 'tl', name: 'Tagalog', en: 'Tagalog', region: 'Southeast Asia' },
    { code: 'jv', name: 'Basa Jawa', en: 'Javanese', region: 'Southeast Asia' },
    { code: 'ar', name: 'العربية', en: 'Arabic', region: 'Middle East' },
    { code: 'fa', name: 'فارسی', en: 'Persian', region: 'Middle East' },
    { code: 'arz', name: 'عربي مصري', en: 'Egyptian Arabic', region: 'Middle East' },
    { code: 'apc', name: 'عربي شامي', en: 'Levantine Arabic', region: 'Middle East' },
    { code: 'apd', name: 'عربي سوداني', en: 'Sudanese Arabic', region: 'Middle East' },
    { code: 'en', name: 'English', en: 'English', region: 'Europe' },
    { code: 'es', name: 'Español', en: 'Spanish', region: 'Europe' },
    { code: 'fr', name: 'Français', en: 'French', region: 'Europe' },
    { code: 'de', name: 'Deutsch', en: 'German', region: 'Europe' },
    { code: 'pt', name: 'Português', en: 'Portuguese', region: 'Europe' },
    { code: 'it', name: 'Italiano', en: 'Italian', region: 'Europe' },
    { code: 'ru', name: 'Русский', en: 'Russian', region: 'Europe' },
    { code: 'nl', name: 'Nederlands', en: 'Dutch', region: 'Europe' },
    { code: 'pl', name: 'Polski', en: 'Polish', region: 'Europe' },
    { code: 'tr', name: 'Türkçe', en: 'Turkish', region: 'Europe' },
    { code: 'sw', name: 'Kiswahili', en: 'Swahili', region: 'Africa' },
    { code: 'ha', name: 'Hausa', en: 'Hausa', region: 'Africa' },
    { code: 'am', name: 'አማርኛ', en: 'Amharic', region: 'Africa' },
    { code: 'yo', name: 'Yorùbá', en: 'Yoruba', region: 'Africa' },
    { code: 'pcm', name: 'Naija', en: 'Nigerian Pidgin', region: 'Africa' }
  ];
  var REGIONS = ['East Asia', 'South Asia', 'Southeast Asia', 'Middle East', 'Europe', 'Africa'];
  var REGION_KEYS = { 'East Asia': 'eastAsia', 'South Asia': 'southAsia', 'Southeast Asia': 'southeastAsia', 'Middle East': 'middleEast', 'Europe': 'europe', 'Africa': 'africa' };

  /* Localized language names for the search index, from the browser's
   * own CLDR data (Intl.DisplayNames) — no 41x41 name table in the
   * dictionaries. Verified in headless Chromium 158: no code throws,
   * but wuu / arz / apc / apd / pcm have no CLDR name in any UI
   * language (of() returns the code itself) and pnb resolves to the
   * odd 'lah' — so a missing/identity result is dropped and the
   * self-name + English name already in the index still cover those
   * rows. The index is rebuilt on every language switch. */
  var displayNamesByUI = {};
  function localizedLangName(code, uiLang) {
    if (typeof Intl === 'undefined' || !Intl.DisplayNames) return null;
    try {
      if (!displayNamesByUI[uiLang]) displayNamesByUI[uiLang] = new Intl.DisplayNames([uiLang], { type: 'language' });
      var v = displayNamesByUI[uiLang].of(code);
      return (v && v !== code) ? v : null;
    } catch (e) { return null; }
  }
  function searchHaystack(l, uiLang) {
    var parts = [l.name, l.en, l.code];
    var loc = localizedLangName(l.code, uiLang);
    if (loc) parts.push(loc);
    return parts.join(' ').toLowerCase();
  }
  function regionTitle(region) {
    if (!initialized) return region;
    var key = REGION_KEYS[region];
    if (!key) return region;
    var v = i18n.t('ui.lang.region.' + key);
    return (typeof v === 'string' && v !== 'ui.lang.region.' + key) ? v : region;
  }
  var SUPPORTED = {};
  LANGS.forEach(function (l) { SUPPORTED[l.code] = l; });

  /* Region/script aliases a plain base-code match would get wrong. */
  var DETECT_ALIASES = {
    'zh-tw': 'zh-TW', 'zh-hk': 'zh-TW', 'zh-mo': 'zh-TW',
    'zh-hant': 'zh-TW', 'zh-hant-tw': 'zh-TW', 'zh-hant-hk': 'zh-TW', 'zh-hant-mo': 'zh-TW',
    'zh-cn': 'zh-CN', 'zh-sg': 'zh-CN', 'zh-my': 'zh-CN',
    'zh-hans': 'zh-CN', 'zh-hans-cn': 'zh-CN', 'zh-hans-sg': 'zh-CN',
    'zh-yue': 'yue', 'yue-hant': 'yue',
    'pt-br': 'pt', 'pt-pt': 'pt'
  };
  function aliasOf(tag) {
    if (!tag) return tag;
    var low = String(tag).trim().toLowerCase().replace(/_/g, '-');
    if (DETECT_ALIASES[low]) return DETECT_ALIASES[low];
    if (low.indexOf('hant') !== -1) return 'zh-TW';
    if (low.indexOf('hans') !== -1) return 'zh-CN';
    return tag;
  }

  var i18n = global.i18next;
  var initialized = false;
  var listeners = [];

  function langMeta(code) { return SUPPORTED[code] || SUPPORTED[FALLBACK]; }

  /* Translate one element (itself, not its descendants). */
  function translateNode(el) {
    if (!el || el.nodeType !== 1 || !initialized) return;
    var key;
    if (el.hasAttribute('data-i18n')) {
      key = el.getAttribute('data-i18n');
      el.textContent = i18n.t(key);
    }
    if (el.hasAttribute('data-i18n-attr')) {
      el.getAttribute('data-i18n-attr').split(',').forEach(function (pair) {
        var parts = pair.split(':');
        if (parts.length === 2) el.setAttribute(parts[0].trim(), i18n.t(parts[1].trim()));
      });
    }
    if (el.hasAttribute('data-i18n-html')) {
      el.innerHTML = i18n.t(el.getAttribute('data-i18n-html'));
    }
  }

  function apply(root) {
    if (!initialized) return;
    root = root || document;
    translateNode(root);
    var nodes = root.querySelectorAll
      ? root.querySelectorAll('[data-i18n], [data-i18n-attr], [data-i18n-html]')
      : [];
    Array.prototype.forEach.call(nodes, translateNode);
    updateChrome();
  }

  /* The language the user (or their browser) asked for, as a supported
   * code: i18n.language when it is one of the 41, otherwise the code
   * i18next resolved to (e.g. navigator "en-US" -> "en"). This is what
   * <html lang/dir>, the switcher label and I18N.current report — even
   * when the strings themselves fell back to English (preview). */
  function currentCode() {
    var lng = i18n.language;
    if (lng && SUPPORTED[lng]) return lng;
    return i18n.resolvedLanguage || lng || FALLBACK;
  }

  /* html lang/dir + switcher button label + current-language check. */
  function updateChrome() {
    var code = currentCode();
    var meta = langMeta(code);
    var html = document.documentElement;
    html.setAttribute('lang', code);
    html.setAttribute('dir', RTL[code] ? 'rtl' : 'ltr');
    var label = document.querySelector('[data-i18n-lang-label]');
    if (label) label.textContent = meta.name;
    var menu = document.querySelector('[data-i18n-switcher] .lang-menu') || document.querySelector('body > .lang-menu');
    if (menu) {
      Array.prototype.forEach.call(menu.querySelectorAll('[data-lang]'), function (btn) {
        if (btn.getAttribute('data-lang') === code) btn.setAttribute('aria-current', 'true');
        else btn.removeAttribute('aria-current');
      });
    }
  }

  /* ---- Language switcher: build 41 options, search, open/close ---- */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function buildMenu() {
    var host = document.querySelector('[data-i18n-lang-groups]');
    if (!host) return;
    var uiLang = currentCode();
    var out = '';
    REGIONS.forEach(function (region) {
      var items = LANGS.filter(function (l) { return l.region === region; });
      if (!items.length) return;
      out += '<div class="lang-group"><p class="lang-group-title">' + esc(regionTitle(region)) + '</p><ul>';
      items.forEach(function (l) {
        out += '<li><button type="button" role="menuitem" data-lang="' + l.code +
          '" data-search="' + esc(searchHaystack(l, uiLang)) + '">' +
          '<span class="lang-name">' + esc(l.name) + '</span>' +
          (l.en !== l.name ? '<span class="lang-en">' + esc(l.en) + '</span>' : '') +
          '<svg class="lang-check" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-check"/></svg>' +
          '</button></li>';
      });
      out += '</ul></div>';
    });
    host.innerHTML = out;
  }

  /* Filter the built menu by query; module-level (not inside
   * wireSwitcher) so a language switch can rebuild the menu and then
   * re-apply the query that is still in the search box. Shows the
   * localized empty state when nothing matches. */
  function filterLangMenu(q) {
    var menu = document.querySelector('.lang-menu');
    if (!menu) return;
    q = (q || '').trim().toLowerCase();
    var anyVisible = false;
    Array.prototype.forEach.call(menu.querySelectorAll('.lang-group'), function (group) {
      var any = false;
      Array.prototype.forEach.call(group.querySelectorAll('li'), function (li) {
        var btnEl = li.querySelector('[data-lang]');
        var hit = !q || (btnEl.getAttribute('data-search') || '').indexOf(q) !== -1;
        li.style.display = hit ? '' : 'none';
        if (hit) any = true;
      });
      group.style.display = any ? '' : 'none';
      if (any) anyVisible = true;
    });
    var empty = menu.querySelector('.lang-empty');
    if (empty) empty.hidden = !(q && !anyVisible);
  }
  /* Rebuild the menu (translated group titles + search index in the new
   * UI language) and re-apply the query still in the search box. */
  function refreshLangMenu() {
    buildMenu();
    var search = document.querySelector('.lang-search-input');
    filterLangMenu(search ? search.value : '');
    /* Re-apply the current-language check: buildMenu replaced the
       buttons, so aria-current must be set again on the fresh nodes. */
    updateChrome();
  }

  /* Mobile bottom sheet (≤560px): the menu is portaled to <body> while
   * open, so its fixed positioning is viewport-relative — inside .topbar
   * it would be contained by the topbar's backdrop-filter instead.
   * Desktop is untouched: the menu never moves there. */
  var SHEET_MQ = '(max-width: 560px)';
  function isSheetMode() {
    return global.matchMedia ? global.matchMedia(SHEET_MQ).matches : false;
  }

  function wireSwitcher() {
    var sw = document.querySelector('[data-i18n-switcher]');
    if (!sw) return;
    var btn = sw.querySelector('.lang-btn');
    var menu = sw.querySelector('.lang-menu');
    var search = sw.querySelector('.lang-search-input');
    var backdrop = document.querySelector('.lang-sheet-backdrop');
    if (!btn || !menu) return;
    var home = null; // where the menu lives when it is not a sheet
    function portalMenu() {
      if (menu.parentNode !== document.body) {
        home = { parent: menu.parentNode, next: menu.nextSibling };
        document.body.appendChild(menu);
      }
    }
    function unportalMenu() {
      if (home && home.parent) {
        home.parent.insertBefore(menu, home.next);
        home = null;
      }
    }
    function lockScroll(on) {
      document.documentElement.classList.toggle('lang-sheet-open', !!on);
    }
    function close() {
      if (menu.hidden) return;
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (backdrop) backdrop.hidden = true;
      lockScroll(false);
      unportalMenu();
      /* Return focus to the trigger. On mobile always; on desktop only
       * when focus was inside the menu, so an outside click does not
       * yank focus away from where the user clicked. */
      if (isSheetMode() || menu.contains(document.activeElement)) {
        btn.focus({ preventScroll: true });
      }
    }
    function open() {
      if (isSheetMode()) {
        portalMenu();
        if (backdrop) backdrop.hidden = false;
        lockScroll(true);
      }
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      if (search) { search.value = ''; filterLangMenu(''); search.focus(); }
    }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (menu.hidden) open(); else close();
    });
    if (backdrop) backdrop.addEventListener('click', function () { close(); });
    document.addEventListener('click', function (e) {
      /* In sheet mode the menu is portaled out of .lang-switcher, so a
       * click inside it must not count as an outside click. */
      if (!sw.contains(e.target) && !menu.contains(e.target)) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });
    /* Rotation / resize across the 560px breakpoint while open: keep the
     * menu in the right place for the layout that is now active. */
    if (global.matchMedia) {
      var mq = global.matchMedia(SHEET_MQ);
      var onViewportChange = function () {
        if (menu.hidden) return;
        if (mq.matches) {
          portalMenu();
          if (backdrop) backdrop.hidden = false;
          lockScroll(true);
        } else {
          if (backdrop) backdrop.hidden = true;
          lockScroll(false);
          unportalMenu();
        }
      };
      if (mq.addEventListener) mq.addEventListener('change', onViewportChange);
      else if (mq.addListener) mq.addListener(onViewportChange);
    }
    if (search) search.addEventListener('input', function () { filterLangMenu(search.value); });
    /* Empty-state clear button: clears the query, restores all groups,
       and returns focus to the search box. */
    var clearBtn = menu.querySelector('.lang-clear');
    if (clearBtn) clearBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (search) { search.value = ''; filterLangMenu(''); search.focus(); }
    });
    menu.addEventListener('click', function (e) {
      var target = e.target.closest ? e.target.closest('[data-lang]') : null;
      if (!target) return;
      close();
      setLang(target.getAttribute('data-lang'));
    });
  }

  function setLang(lang) {
    if (!SUPPORTED[lang]) lang = FALLBACK;
    var sw = document.querySelector('[data-i18n-switcher]');
    var label = document.querySelector('[data-i18n-lang-label]');
    if (sw) sw.classList.add('is-loading');
    if (label) label.textContent = langMeta(lang).name; // show intent at once
    return i18n.changeLanguage(lang).then(function () {
      if (sw) sw.classList.remove('is-loading');
    });
  }

  /* ---- Public shim (same surface the old library exposed) ---- */
  var shim = {
    t: function (key, vars) {
      if (initialized) return i18n.t(key, vars);
      /* Before init completes, the page's hard-coded English is the truth. */
      var el = document.querySelector('[data-i18n="' + key + '"]');
      return el ? el.textContent : key;
    },
    setLang: setLang,
    apply: apply,
    onChange: function (fn) { listeners.push(fn); i18n.on('languageChanged', fn); },
    addLocales: function (dict) {
      Object.keys(dict || {}).forEach(function (code) {
        i18n.addResourceBundle(code, 'translation', dict[code], true, true);
      });
    },
    LANGS: LANGS,
    i18n: i18n
  };
  Object.defineProperty(shim, 'current', {
    get: function () { return currentCode(); }
  });
  global.I18N = shim;

  /* ---- Degraded mode: i18next (or a plugin) failed to load — e.g. a
     cached 404. The menu above is already built and wired; translation
     falls back to fetching the dictionaries directly, with the same
     nested-key lookup and the same apply() path. English needs no fetch:
     the hard-coded DOM text is the truth. */
  var degradedDict = null;
  function degradedT(key) {
    if (degradedDict) {
      var cur = degradedDict, parts = key.split('.');
      for (var i = 0; i < parts.length; i++) { if (cur == null) return key; cur = cur[parts[i]]; }
      if (typeof cur === 'string') return cur;
    }
    var el = document.querySelector('[data-i18n="' + key + '"]');
    return el ? el.textContent : key;
  }
  function fireListeners(code) {
    listeners.forEach(function (fn) { try { fn(code); } catch (e) {} });
  }
  function degradedLoad(code) {
    if (!SUPPORTED[code]) code = FALLBACK;
    if (code === FALLBACK) {
      degradedDict = null;
      i18n.language = FALLBACK; i18n.resolvedLanguage = FALLBACK;
      i18n.isInitialized = true;
      try { localStorage.setItem(STORAGE_KEY, FALLBACK); } catch (e) {}
      apply(document);
      refreshLangMenu();
      fireListeners(FALLBACK);
      return Promise.resolve();
    }
    return fetch('i18n/locales/' + code + '.json?v=7').then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (json) {
      degradedDict = json;
      i18n.language = code; i18n.resolvedLanguage = code;
      i18n.isInitialized = true;
      try { localStorage.setItem(STORAGE_KEY, code); } catch (e) {}
      apply(document);
      refreshLangMenu();
      fireListeners(code);
    }).catch(function () {
      degradedDict = null;
      i18n.language = FALLBACK; i18n.resolvedLanguage = FALLBACK;
      apply(document);
    });
  }
  function degradedInit() {
    /* Swap the i18n handle for a fetch-based one; the rest of this file
       (translateNode / apply / setLang / shim) keeps working unchanged. */
    i18n = {
      t: degradedT,
      language: FALLBACK,
      resolvedLanguage: FALLBACK,
      isInitialized: false,
      on: function (ev, fn) { if (ev === 'languageChanged') listeners.push(fn); },
      changeLanguage: degradedLoad
    };
    shim.i18n = i18n;
    initialized = true;
    var initial = FALLBACK;
    try { initial = localStorage.getItem(STORAGE_KEY) || ''; } catch (e) {}
    if (!initial) {
      initial = aliasOf(navigator.language || 'en');
      if (!SUPPORTED[initial]) {
        var base = String(initial).split('-')[0];
        initial = SUPPORTED[base] ? base : FALLBACK;
      }
    }
    if (!SUPPORTED[initial]) initial = FALLBACK;
    if (initial === FALLBACK) apply(document);
    else degradedLoad(initial);
  }

  /* ---- Init ---- */
  buildMenu();
  wireSwitcher();

  var hasVendor = !!(global.i18next && global.i18nextBrowserLanguageDetector && global.i18nextHttpBackend);
  if (!hasVendor) {
    degradedInit();
  } else {
  var options = {
    fallbackLng: { 'zh-TW': ['zh-CN', 'en'], 'default': ['en'] },
    supportedLngs: LANGS.map(function (l) { return l.code; }),
    load: 'currentOnly',
    interpolation: { prefix: '{', suffix: '}', escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: STORAGE_KEY,
      caches: ['localStorage'],
      convertDetectedLanguage: aliasOf
    }
  };
  var chain = i18n.use(global.i18nextBrowserLanguageDetector);
  if (global.LYRA_I18N_RESOURCES) {
    /* Preview / test hook: dictionaries are already inlined; no backend. */
    options.resources = global.LYRA_I18N_RESOURCES;
  } else {
    chain = chain.use(global.i18nextHttpBackend);
    options.backend = { loadPath: 'i18n/locales/{{lng}}.json?v=7' };
  }
  try {
    chain.init(options, function (err) {
      if (err) { degradedInit(); return; }
      initialized = true;
      apply(document);
    });
  } catch (e) {
    degradedInit();
  }
  }
  i18n.on('languageChanged', function () { apply(document); refreshLangMenu(); });

  /* API-rendered cards (and any later DOM) translate automatically. */
  if ('MutationObserver' in global) {
    var observer = new MutationObserver(function (records) {
      if (!initialized) return;
      records.forEach(function (rec) {
        Array.prototype.forEach.call(rec.addedNodes, function (node) {
          if (node.nodeType === 1) apply(node);
        });
      });
    });
    if (document.body) observer.observe(document.body, { childList: true, subtree: true });
  }
})(window);
