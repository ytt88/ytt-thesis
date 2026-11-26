/* =========================================================
   YTT 碩論 — 靜態網站引擎
   - 讀 content/site.json 與各區塊的 section.json 組出目錄
   - hash 路由：#/  #/區塊  #/區塊/頁  #/區塊/頁/子頁 …
   - Markdown 由 marked 在瀏覽器端轉成 HTML
   一般使用者不需要修改這個檔案。
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 主題 ---------- */
  var THEMES = [
    { id: 'forest-sun',    name: '森林陽光', colors: ['#5f9a4e', '#f2c14e', '#fbf6e6'], meta: '#eef2de' },
    { id: 'misty-lake',    name: '晨霧湖畔', colors: ['#3f7891', '#a59bc9', '#eef3f5'], meta: '#e7eef1' },
    { id: 'autumn-maple',  name: '秋楓暖陽', colors: ['#b4532c', '#e5a137', '#f8ecdb'], meta: '#f5e6d2' },
    { id: 'sakura-spring', name: '櫻花春日', colors: ['#e48aa5', '#8fb873', '#fdf0f3'], meta: '#fbecef' },
    { id: 'night-firefly', name: '夜森螢光', colors: ['#0f1a17', '#a6d66a', '#f2df6e'], meta: '#0d1614' }
  ];
  var DEFAULT_THEME = 'forest-sun';
  var THEME_KEY = 'ytt-theme';
  var NAV_KEY = 'ytt-nav-collapsed';
  var SECTION_ICONS = ['📖', '💬', '🎓', '🌿', '🍃', '☀️'];

  var VIDEO_EXT = { mp4: 1, webm: 1, mov: 1, m4v: 1, ogv: 1 };
  var AUDIO_EXT = { mp3: 1, wav: 1, m4a: 1, ogg: 1, oga: 1, aac: 1, flac: 1 };
  var HTML_EXT = { html: 1, htm: 1 };

  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* 無痕模式等情況忽略 */ } }
  };

  var S = {
    site: null,
    repo: '',
    branch: 'main',
    roots: [],          // 目錄第一層：首頁、各區塊、額外頁
    sections: [],
    byRoute: Object.create(null),
    flat: [],           // 上一頁／下一頁的順序
    token: 0,
    tocObserver: null
  };

  var mqMobile = window.matchMedia('(max-width: 900px)');
  var mqNarrow = window.matchMedia('(max-width: 1250px)');

  /* ---------- 小工具 ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function h(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (attrs[k] == null || attrs[k] === false) return;
      if (k === 'class') e.className = attrs[k];
      else e.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    });
    if (html != null) e.innerHTML = html;
    return e;
  }
  function encodePath(p) { return String(p).split('/').map(encodeURIComponent).join('/'); }
  function routeHref(route) { return '#/' + encodePath(route); }
  function extOf(u) {
    var clean = String(u || '').split('#')[0].split('?')[0];
    var m = clean.match(/\.([a-z0-9]+)$/i);
    if (/\.lottie\.json$/i.test(clean)) return 'lottie';
    return m ? m[1].toLowerCase() : '';
  }
  function dirOf(p) { var i = p.lastIndexOf('/'); return i >= 0 ? p.slice(0, i + 1) : ''; }
  function normalizePath(p) {
    var out = [];
    p.split('/').forEach(function (seg, i, arr) {
      if (seg === '..') { if (out.length) out.pop(); }
      else if (seg !== '.' && (seg !== '' || i === arr.length - 1)) out.push(seg);
    });
    return out.join('/');
  }
  function stripBom(t) { return t.charCodeAt(0) === 0xFEFF ? t.slice(1) : t; }

  /* 媒體／連結路徑：
     - http(s)://、// 、#、mailto: 等 → 不動
     - /media/x.mp4（開頭斜線）→ 視為網站根目錄，改成 media/x.mp4（GitHub Pages 子路徑才不會壞）
     - ./x.png 或 ../x.png → 相對於這份 md 檔所在資料夾
     - media/x.mp4 → 從網站根目錄起算（建議寫法） */
  function resolveUrl(u, node) {
    if (!u) return u;
    u = String(u).trim();
    if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u)) return u;
    if (/^\/[^\/]/.test(u)) return u.replace(/^\/+/, '');
    if (/^\.\.?\//.test(u) && node && node.file) return normalizePath(dirOf(node.file) + u);
    return u;
  }

  function youtubeInfo(u) {
    var s = String(u || '').trim();
    var m = s.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(\S*)$/i);
    if (!m) return null;
    var t = (m[2] || '').match(/[?&#](?:t|start)=(\d+)/);
    return { id: m[1], start: t ? t[1] : null };
  }
  function youtubeEmbedHtml(info, title) {
    var src = 'https://www.youtube-nocookie.com/embed/' + info.id + (info.start ? '?start=' + info.start : '');
    return '<div class="embed embed-video"><iframe src="' + esc(src) + '" title="' + esc(title || 'YouTube 影片') +
      '" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
      'referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>';
  }

  /* ---------- 讀取檔案 ---------- */
  function fetchText(path) {
    return fetch(encodePath(path), { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) return null;
      return res.text().then(stripBom);
    }).catch(function () { return null; });
  }
  function fetchJSON(path) {
    return fetchText(path).then(function (t) {
      if (t == null) { var e = new Error('找不到檔案'); e.kind = 'missing'; throw e; }
      try { return JSON.parse(t); }
      catch (err) { var e2 = new Error(err.message); e2.kind = 'json'; throw e2; }
    });
  }

  /* =========================================================
     主題切換
     ========================================================= */
  function themeById(id) {
    for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i];
    return null;
  }
  function swatchBg(t) {
    return 'linear-gradient(135deg,' + t.colors[0] + ' 0 42%,' + t.colors[1] + ' 42% 72%,' + t.colors[2] + ' 72%)';
  }
  function applyTheme(id, save) {
    var t = themeById(id) || themeById(DEFAULT_THEME);
    document.documentElement.setAttribute('data-theme', t.id);
    $('#themeBtnName').textContent = t.name;
    $('#themeBtnSwatch').style.background = swatchBg(t);
    $$('.theme-opt').forEach(function (b) { b.setAttribute('aria-checked', b.dataset.theme === t.id ? 'true' : 'false'); });
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t.meta);
    if (save) store.set(THEME_KEY, t.id);
  }
  function initThemePicker() {
    var btn = $('#themeBtn'), menu = $('#themeMenu');
    menu.appendChild(h('div', { class: 'menu-title' }, '選擇網站風格'));
    THEMES.forEach(function (t) {
      var b = h('button', { type: 'button', class: 'theme-opt', role: 'menuitemradio', 'data-theme': t.id, 'aria-checked': 'false' },
        '<span class="sw" style="background:' + swatchBg(t) + '"></span><span>' + esc(t.name) + '</span><span class="check">✔</span>');
      b.addEventListener('click', function () { applyTheme(t.id, true); closeMenu(); btn.focus(); });
      menu.appendChild(b);
    });
    function openMenu() { menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); var c = $('.theme-opt[aria-checked="true"]', menu); if (c) c.focus(); }
    function closeMenu() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    btn.addEventListener('click', function (e) { e.stopPropagation(); if (menu.hidden) openMenu(); else closeMenu(); });
    document.addEventListener('click', function (e) { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { closeMenu(); btn.focus(); } });
    menu.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      var opts = $$('.theme-opt', menu), i = opts.indexOf(document.activeElement);
      i = e.key === 'ArrowDown' ? (i + 1) % opts.length : (i - 1 + opts.length) % opts.length;
      opts[i].focus();
    });
    applyTheme(store.get(THEME_KEY) || document.documentElement.getAttribute('data-theme') || DEFAULT_THEME, false);
  }

  /* =========================================================
     左側目錄開關
     ========================================================= */
  function initNavToggle() {
    var root = document.documentElement;
    if (/\bpre-nav-collapsed\b/.test(root.className)) {
      document.body.classList.add('nav-collapsed');
      root.className = root.className.replace(/\s*\bpre-nav-collapsed\b/, '');
    }
    var btn = $('#navToggle');
    function sync() {
      var open = mqMobile.matches ? document.body.classList.contains('nav-open') : !document.body.classList.contains('nav-collapsed');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    btn.addEventListener('click', function () {
      if (mqMobile.matches) document.body.classList.toggle('nav-open');
      else {
        var c = document.body.classList.toggle('nav-collapsed');
        store.set(NAV_KEY, c ? '1' : '0');
      }
      sync();
    });
    $('#backdrop').addEventListener('click', function () { document.body.classList.remove('nav-open'); sync(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('nav-open')) { document.body.classList.remove('nav-open'); sync(); } });
    if (mqMobile.addEventListener) mqMobile.addEventListener('change', sync);
    S.syncNav = sync;
    sync();
  }
  function closeMobileNav() {
    if (document.body.classList.contains('nav-open')) { document.body.classList.remove('nav-open'); if (S.syncNav) S.syncNav(); }
  }

  /* =========================================================
     建立目錄樹
     ========================================================= */
  function mkNode(o) {
    o.children = o.children || [];
    return o;
  }
  function mapPages(pages, parent, base) {
    if (!Array.isArray(pages)) return [];
    return pages.filter(function (p) { return p && p.id; }).map(function (p) {
      var n = mkNode({
        id: String(p.id),
        route: parent.route + '/' + p.id,
        title: p.title || p.id,
        file: p.file ? base + String(p.file).replace(/^\.?\/+/, '') : null,
        kind: 'page',
        section: parent.section,
        base: base,
        parent: parent
      });
      n.children = mapPages(p.children, n, base);
      return n;
    });
  }
  function loadSection(s, idx) {
    var folder = s.folder || s.id;
    var base = 'content/' + folder + '/';
    var node = mkNode({
      id: s.id, route: s.id, title: s.title || s.id, kind: 'section', base: base, folder: folder,
      desc: s.description || '', icon: s.icon || SECTION_ICONS[idx % SECTION_ICONS.length],
      sectionJson: base + 'section.json', file: base + 'index.md', parent: null
    });
    node.section = node;
    return fetchJSON(node.sectionJson).then(function (sj) {
      if (!s.title && sj.title) node.title = sj.title;
      if (!node.desc && sj.description) node.desc = sj.description;
      node.file = base + String(sj.index || 'index.md').replace(/^\.?\/+/, '');
      node.children = mapPages(sj.pages, node, base);
      return node;
    }).catch(function (err) {
      node.missing = true;
      node.error = err;
      return node;
    });
  }
  function register(n) {
    S.byRoute[n.route] = n;
    if (n.file && !(n.file in S.byFile)) S.byFile[n.file] = n;
    S.flat.push(n);
    n.children.forEach(register);
  }
  function buildTree() {
    var site = S.site;
    var home = mkNode({ id: '', route: '', title: '首頁', kind: 'home', file: 'content/' + (site.home || 'home.md'), icon: '🏠' });
    return Promise.all((site.sections || []).map(loadSection)).then(function (secs) {
      S.sections = secs;
      var extras = (Array.isArray(site.pages) ? site.pages : []).filter(function (p) { return p && p.id && p.file; }).map(function (p) {
        var n = mkNode({ id: p.id, route: String(p.id), title: p.title || p.id, kind: 'extra', file: 'content/' + String(p.file).replace(/^\.?\/+/, ''), icon: p.icon || '✨', base: 'content/' });
        n.children = mapPages(p.children, n, 'content/');
        n.section = null;
        return n;
      });
      S.extras = extras;
      S.roots = [home].concat(secs, extras);
      S.byRoute = Object.create(null);
      S.byFile = Object.create(null);
      S.flat = [];
      S.roots.forEach(register);
    });
  }

  /* ---------- 目錄 HTML ---------- */
  var CARET = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function navItem(n) {
    var li = h('li', { 'data-route': n.route });
    var row = h('div', { class: 'tree-row' });
    if (n.children.length) {
      var b = h('button', { type: 'button', class: 'caret', 'aria-label': '展開／收合「' + n.title + '」', 'aria-expanded': 'false' }, CARET);
      b.addEventListener('click', function () {
        var open = li.classList.toggle('open');
        b.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      row.appendChild(b);
    } else {
      row.appendChild(h('span', { class: 'caret-spacer' }));
    }
    var label = (n.icon && !n.parent ? n.icon + ' ' : '') + esc(n.title) + (n.missing ? '<span class="tag">籌備中</span>' : '');
    row.appendChild(h('a', { href: routeHref(n.route) }, label));
    li.appendChild(row);
    if (n.children.length) {
      var ul = h('ul');
      n.children.forEach(function (c) { ul.appendChild(navItem(c)); });
      li.appendChild(ul);
    }
    return li;
  }
  function renderNav() {
    var tree = $('#navTree');
    tree.innerHTML = '';
    var ul = h('ul', { class: 'tree' });
    S.roots.forEach(function (n, i) {
      if (n.kind === 'extra' && S.roots[i - 1] && S.roots[i - 1].kind !== 'extra') {
        ul.appendChild(h('li', { class: 'nav-sep', role: 'presentation' }));
      }
      ul.appendChild(navItem(n));
    });
    tree.appendChild(ul);
  }
  function setNavActive(node) {
    $$('#navTree li.active').forEach(function (li) { li.classList.remove('active'); });
    if (!node) return;
    var li = null;
    $$('#navTree li[data-route]').some(function (x) { if (x.getAttribute('data-route') === node.route) { li = x; return true; } return false; });
    if (!li) return;
    li.classList.add('active');
    if (node.children.length) li.classList.add('open');
    var p = li.parentElement;
    while (p && p.id !== 'navTree') {
      if (p.tagName === 'LI') p.classList.add('open');
      p = p.parentElement;
    }
    $$('#navTree li.open > .tree-row .caret').forEach(function (c) { c.setAttribute('aria-expanded', 'true'); });
    var a = $('a', li);
    if (a && a.scrollIntoView) {
      var r = a.getBoundingClientRect(), side = $('#sidebar').getBoundingClientRect();
      if (r.top < side.top || r.bottom > side.bottom) a.scrollIntoView({ block: 'center' });
    }
  }

  /* =========================================================
     Markdown → HTML
     ========================================================= */
  function preprocess(md) {
    var lines = String(md).replace(/\r\n?/g, '\n').split('\n');
    var fence = null, defs = Object.create(null), order = [], body = [];
    // 第一輪：收集註腳定義、轉換單獨一行的 YouTube 網址
    lines.forEach(function (line) {
      var f = line.match(/^\s{0,3}(`{3,}|~{3,})/);
      if (f) {
        if (!fence) fence = f[1][0];
        else if (f[1][0] === fence) fence = null;
        body.push(line);
        return;
      }
      if (fence) { body.push(line); return; }
      var d = line.match(/^\[\^([^\]\s]+)\]:\s*(.*)$/);
      if (d) { defs[d[1]] = d[2]; return; }
      var y = line.match(/^\s*<?(https?:\/\/\S+?)>?\s*$/);
      var info = y && youtubeInfo(y[1]);
      if (info) { body.push('', youtubeEmbedHtml(info), ''); return; }
      body.push(line);
    });
    // 第二輪：註腳引用 [^1] → 上標
    fence = null;
    var nums = Object.create(null);
    body = body.map(function (line) {
      var f = line.match(/^\s{0,3}(`{3,}|~{3,})/);
      if (f) { if (!fence) fence = f[1][0]; else if (f[1][0] === fence) fence = null; return line; }
      if (fence) return line;
      return line.replace(/\[\^([^\]\s]+)\]/g, function (all, id) {
        if (!(id in defs)) return all;
        if (!(id in nums)) { order.push(id); nums[id] = order.length; }
        var safe = esc(id);
        return '<sup class="fnref" id="fnref-' + safe + '"><a href="#fn-' + safe + '">' + nums[id] + '</a></sup>';
      });
    });
    var foot = '';
    if (order.length) {
      foot = '<section class="footnotes"><h4>註腳</h4><ol>' + order.map(function (id) {
        var inner = window.marked ? window.marked.parseInline(defs[id]) : esc(defs[id]);
        return '<li id="fn-' + esc(id) + '">' + inner + ' <a class="fn-back" href="#fnref-' + esc(id) + '" aria-label="回到正文">↩</a></li>';
      }).join('') + '</ol></section>';
    }
    return { text: body.join('\n'), foot: foot };
  }

  function soleChildOfP(el) {
    var p = el.parentElement;
    if (!p || p.tagName !== 'P') return null;
    var others = Array.prototype.some.call(p.childNodes, function (c) {
      return c !== el && !(c.nodeType === 3 && !c.textContent.trim()) && !(c.nodeType === 1 && c.tagName === 'BR');
    });
    return others ? null : p;
  }

  function mediaFigure(kind, src, alt, raw) {
    var fig = h('figure', { class: kind + '-fig' });
    if (kind === 'video') {
      fig.appendChild(h('video', { controls: true, preload: 'metadata', playsinline: true, src: src, 'aria-label': alt || '影片' },
        '<p class="media-fallback">您的瀏覽器無法播放此影片，<a href="' + esc(src) + '">點此下載</a>。</p>'));
    } else if (kind === 'audio') {
      fig.appendChild(h('audio', { controls: true, preload: 'metadata', src: src, 'aria-label': alt || '音訊' },
        '<a href="' + esc(src) + '">下載音訊</a>'));
    } else if (kind === 'html') {
      var wrap = h('div', { class: 'embed embed-anim' });
      wrap.appendChild(h('iframe', { src: src, title: alt || '動畫', loading: 'lazy' }));
      fig.appendChild(wrap);
    } else if (kind === 'youtube') {
      fig.innerHTML = youtubeEmbedHtml(raw, alt);
    }
    if (alt) fig.appendChild(h('figcaption', null, esc(alt)));
    return fig;
  }

  function slugify(text, used) {
    var base = String(text).trim().toLowerCase()
      .replace(/[\s　]+/g, '-')
      .replace(/[^\wÀ-￿-]/g, '')
      .replace(/[、-〿！-／：-＠]/g, '')
      .replace(/^-+|-+$/g, '') || 'section';
    var id = base, i = 2;
    while (used[id]) id = base + '-' + (i++);
    used[id] = 1;
    return id;
  }

  function postProcess(frag, node) {
    // 圖片語法 → 影片／聲音／動畫／一般圖片
    $$('img', frag).forEach(function (img) {
      var raw = img.getAttribute('src') || '';
      var alt = img.getAttribute('alt') || '';
      var ext = extOf(raw);
      var src = resolveUrl(raw, node);
      var yt = youtubeInfo(raw);
      var fig = null;
      if (yt) fig = mediaFigure('youtube', src, alt, yt);
      else if (VIDEO_EXT[ext]) fig = mediaFigure('video', src, alt);
      else if (AUDIO_EXT[ext]) fig = mediaFigure('audio', src, alt);
      else if (HTML_EXT[ext]) fig = mediaFigure('html', src, alt);
      if (fig) {
        var p = soleChildOfP(img);
        (p || img).replaceWith(fig);
        return;
      }
      img.setAttribute('src', src);
      img.setAttribute('loading', 'lazy');
      img.setAttribute('decoding', 'async');
      var p2 = soleChildOfP(img);
      if (p2 && alt && !img.closest('a')) {
        var f2 = h('figure', { class: 'img-fig' });
        p2.replaceWith(f2);
        f2.appendChild(img);
        f2.appendChild(h('figcaption', null, esc(alt)));
      }
    });
    // 內嵌 HTML 的 src（video/audio/source/iframe）也處理相對路徑
    $$('video[src], audio[src], source[src], iframe[src], embed[src]', frag).forEach(function (e) {
      e.setAttribute('src', resolveUrl(e.getAttribute('src'), node));
    });
    $$('video[poster]', frag).forEach(function (e) { e.setAttribute('poster', resolveUrl(e.getAttribute('poster'), node)); });
    $$('video', frag).forEach(function (v) { if (!v.hasAttribute('preload')) v.setAttribute('preload', 'metadata'); v.setAttribute('playsinline', ''); });
    // 連結
    $$('a[href]', frag).forEach(function (a) {
      var raw = a.getAttribute('href');
      if (/^#/.test(raw)) return;
      var mdRoute = mdLinkToRoute(raw, node);
      if (mdRoute) { a.setAttribute('href', mdRoute); return; }
      var href = resolveUrl(raw, node);
      a.setAttribute('href', href);
      if (/^https?:\/\//i.test(href) && href.indexOf(location.origin) !== 0) {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener');
      }
    });
    // 表格外包一層，手機可左右捲動
    $$('table', frag).forEach(function (t) {
      if (t.parentElement && t.parentElement.classList.contains('table-wrap')) return;
      var w = h('div', { class: 'table-wrap' });
      t.replaceWith(w);
      w.appendChild(t);
    });
    // 標題加 id
    var used = Object.create(null);
    $$('h1, h2, h3, h4', frag).forEach(function (hd) {
      if (hd.id) { used[hd.id] = 1; return; }
      hd.id = slugify(hd.textContent, used);
    });
  }

  /* 站內 .md 相對連結（如 ch1/1-1.md、../ch3/3-1.md、ch1.md#錨點）→ hash 路由
     路徑相對於「目前這個 md 檔所在資料夾」；開頭 / 或 content/ 視為從網站根目錄起算。
     對照不到的回傳 null（保留原樣）。 */
  function mdLinkToRoute(raw, node) {
    if (!raw || /^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(raw)) return null;
    var parts = String(raw).split('#');
    var path = parts[0].split('?')[0];
    var anchor = parts.length > 1 ? parts.slice(1).join('#') : '';
    if (!/\.md$/i.test(path)) return null;
    try { path = decodeURIComponent(path); } catch (e) { /* 保留 */ }
    var full;
    if (/^\//.test(path)) full = normalizePath(path.replace(/^\/+/, ''));
    else if (/^content\//.test(path)) full = normalizePath(path);
    else full = normalizePath(dirOf((node && node.file) || 'content/') + path);
    var target = S.byFile[full];
    if (!target) {
      var lower = full.toLowerCase();
      Object.keys(S.byFile).some(function (k) { if (k.toLowerCase() === lower) { target = S.byFile[k]; return true; } return false; });
    }
    if (!target) return null;
    var href = routeHref(target.route);
    if (anchor) {
      try { anchor = decodeURIComponent(anchor); } catch (e2) { /* 保留 */ }
      href += '?h=' + encodeURIComponent(anchor);
    }
    return href;
  }

  /* 找頁內錨點：先比對 id，再比對標題文字 */
  function findAnchor(article, anchor) {
    if (!anchor) return null;
    var el = document.getElementById(anchor);
    if (el && article.contains(el)) return el;
    var slug = slugify(anchor, {});
    var heads = $$('h1, h2, h3, h4, h5, h6', article);
    var norm = function (s) { return String(s).replace(/[\s　]+/g, '').toLowerCase(); };
    var key = norm(anchor);
    return heads.filter(function (hd) { return hd.id === slug; })[0] ||
      heads.filter(function (hd) { return norm(hd.textContent) === key; })[0] ||
      heads.filter(function (hd) { return norm(hd.textContent).indexOf(key) >= 0; })[0] || null;
  }
  function currentAnchor() {
    var m = (location.hash || '').match(/[?&]h=([^&]*)/);
    if (!m) return '';
    try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
  }

  function mdToFragment(md, node) {
    var pre = preprocess(md);
    var html;
    if (window.marked && window.marked.parse) {
      try { html = window.marked.parse(pre.text, { gfm: true, breaks: true }); }
      catch (e) { html = '<pre>' + esc(md) + '</pre>'; }
    } else {
      html = '<div class="notice"><p>⚠️ Markdown 轉換程式（marked）沒有載入，可能是網路問題，以下顯示原始文字。</p></div><pre>' + esc(md) + '</pre>';
    }
    var tpl = document.createElement('template');   // template 內容是「惰性」的：還不會開始下載圖片/影片
    tpl.innerHTML = html + pre.foot;
    postProcess(tpl.content, node);
    return tpl.content;
  }

  /* =========================================================
     GitHub 連結
     ========================================================= */
  function ghEdit(path) { return 'https://github.com/' + S.repo + '/edit/' + encodeURIComponent(S.branch) + '/' + encodePath(path); }
  function ghNew(dir, filename) {
    return 'https://github.com/' + S.repo + '/new/' + encodeURIComponent(S.branch) + '/' + encodePath(dir.replace(/\/+$/, '')) +
      (filename ? '?filename=' + encodeURIComponent(filename) : '');
  }
  function ghReadme(anchor) { return 'https://github.com/' + S.repo + '/blob/' + encodeURIComponent(S.branch) + '/README.md' + (anchor ? '#' + encodeURIComponent(anchor) : ''); }

  /* =========================================================
     頁面組裝
     ========================================================= */
  function findNode(route) {
    if (route in S.byRoute) return S.byRoute[route];
    var segs = route.split('/');
    var sec = S.byRoute[segs[0]];
    if (!sec || segs.length < 2) return null;
    var last = segs[segs.length - 1], hit = null;
    (function walk(list) {
      list.some(function (n) { if (n.id === last) { hit = n; return true; } walk(n.children); return !!hit; });
    })(sec.children);
    return hit;
  }
  function currentRoute() {
    var hs = location.hash || '';
    if (hs.indexOf('#/') !== 0) return '';
    var r = hs.slice(2);
    try { r = decodeURIComponent(r); } catch (e) { /* 保留原樣 */ }
    return r.split('?')[0].replace(/^\/+|\/+$/g, '');
  }
  function chainOf(node) {
    var c = [];
    for (var n = node; n; n = n.parent) c.unshift(n);
    return c;
  }

  function breadcrumbs(node) {
    var nav = h('nav', { class: 'crumbs', 'aria-label': '目前位置' });
    if (!node || node.kind === 'home') { nav.innerHTML = '<span class="here">🏠 首頁</span>'; return nav; }
    var parts = ['<a href="#/">🏠 首頁</a>'];
    var chain = chainOf(node);
    chain.forEach(function (n, i) {
      parts.push('<span class="sep">›</span>');
      if (i === chain.length - 1) parts.push('<span class="here">' + esc(n.title) + '</span>');
      else parts.push('<a href="' + routeHref(n.route) + '">' + esc(n.title) + '</a>');
    });
    nav.innerHTML = parts.join('');
    return nav;
  }

  function childDirFor(node) {
    if (node.kind === 'section') return node.base;
    if (node.file) return node.file.replace(/\.md$/i, '') + '/';
    return (node.base || 'content/') + node.id + '/';
  }

  function addPageHelp(node) {
    var sec = node.section;
    if (!sec || sec.missing) return null;
    var dir = childDirFor(node);
    var relDir = dir.indexOf(sec.base) === 0 ? dir.slice(sec.base.length) : dir;
    var where = node.kind === 'section' ? '最外層的 <code>"pages": [ … ]</code> 裡' : '「' + esc(node.title) + '」那一筆的 <code>"children": [ … ]</code> 裡（沒有就自己加上）';
    var d = h('details', { class: 'addpage' });
    d.innerHTML =
      '<summary class="btn">＋ 新增子頁</summary>' +
      '<div class="pop">' +
      '<h4>在「' + esc(node.title) + '」底下新增一頁</h4>' +
      '<ol>' +
      '<li><a href="' + ghNew(dir, 'new-page.md') + '" target="_blank" rel="noopener">在 GitHub 建立新的 .md 檔</a>（檔名請用英文或數字，例如 <code>new-page.md</code>），寫好內容後按 <b>Commit changes</b>。</li>' +
      '<li><a href="' + ghEdit(sec.sectionJson) + '" target="_blank" rel="noopener">編輯 section.json</a>，在' + where + '加入一筆：' +
      '<pre><code>{ "id": "new-page", "title": "新頁面標題", "file": "' + esc(relDir) + 'new-page.md" }</code></pre>多筆之間用逗號分隔。</li>' +
      '<li>等 1～2 分鐘，重新整理網頁就會出現在左側目錄。</li>' +
      '</ol>' +
      '<a href="' + ghReadme('新增子頁') + '" target="_blank" rel="noopener">📘 看完整圖文教學（README）</a>' +
      '</div>';
    return d;
  }

  function toolsBar(node, hasFile) {
    var bar = h('div', { class: 'page-tools' });
    bar.appendChild(breadcrumbs(node));
    var acts = h('div', { class: 'actions' });
    if (node && node.file && S.repo) {
      if (hasFile) acts.appendChild(h('a', { class: 'btn', href: ghEdit(node.file), target: '_blank', rel: 'noopener', title: '在 GitHub 上修改這一頁的 Markdown' }, '✏️ 編輯此頁'));
      else acts.appendChild(h('a', { class: 'btn btn-primary', href: ghNew(dirOf(node.file), node.file.slice(dirOf(node.file).length)), target: '_blank', rel: 'noopener' }, '🌱 在 GitHub 建立此頁'));
    }
    if (node && S.repo) { var add = addPageHelp(node); if (add) acts.appendChild(add); }
    bar.appendChild(acts);
    return bar;
  }

  function missingView(node, route) {
    var box = h('div', { class: 'notice' });
    var title = node ? node.title : '找不到這一頁';
    var msg;
    if (!node) {
      msg = '網址 <code>#/' + esc(route) + '</code> 沒有對應的頁面。可能是 section.json 還沒登記，或網址打錯了。';
    } else if (node.kind === 'section' && node.missing && node.error && node.error.kind === 'json') {
      msg = '這個區塊的 <code>' + esc(node.sectionJson) + '</code> 格式有誤，請檢查逗號、雙引號、括號是否成對。<br><small class="muted">錯誤訊息：' + esc(node.error.message) + '</small>';
    } else if (node.kind === 'section' && node.missing) {
      msg = '這個區塊還在籌備中（尚未建立 <code>' + esc(node.sectionJson) + '</code>）。';
    } else {
      msg = '這一頁的內容檔案 <code>' + esc(node.file || '(未指定檔案)') + '</code> 還沒有建立。';
    }
    box.innerHTML = '<div class="big">🌱</div><h2>此頁尚未建立</h2><p><b>' + esc(title) + '</b></p><p>' + msg + '</p>';
    var btns = h('div', { class: 'btns' });
    if (node && S.repo) {
      if (node.kind === 'section' && node.missing && node.error && node.error.kind === 'json') {
        btns.appendChild(h('a', { class: 'btn btn-primary', href: ghEdit(node.sectionJson), target: '_blank', rel: 'noopener' }, '✏️ 修正 section.json'));
      } else if (node.kind === 'section' && node.missing) {
        btns.appendChild(h('a', { class: 'btn btn-primary', href: ghNew(node.base, 'section.json'), target: '_blank', rel: 'noopener' }, '🌱 在 GitHub 建立 section.json'));
      } else if (node.file) {
        btns.appendChild(h('a', { class: 'btn btn-primary', href: ghNew(dirOf(node.file), node.file.slice(dirOf(node.file).length)), target: '_blank', rel: 'noopener' }, '🌱 在 GitHub 建立此頁'));
      }
    }
    btns.appendChild(h('a', { class: 'btn', href: '#/' }, '🏠 回首頁'));
    box.appendChild(btns);
    return box;
  }

  function childList(node) {
    if (!node || !node.children.length || node.kind === 'home') return null;
    var box = h('div', { class: 'child-list' });
    box.appendChild(h('div', { class: 'child-list-title' }, '📑 本節頁面'));
    var ul = h('ul');
    node.children.forEach(function (c) {
      ul.appendChild(h('li', null, '<a href="' + routeHref(c.route) + '">' + esc(c.title) + '</a>' +
        (c.children.length ? '<span class="count">（' + c.children.length + ' 個子頁）</span>' : '')));
    });
    box.appendChild(ul);
    return box;
  }

  function countPages(n) { return n.children.reduce(function (s, c) { return s + 1 + countPages(c); }, 0); }
  function sectionCards() {
    var wrap = h('div', { class: 'cards' });
    S.sections.forEach(function (s) {
      var meta = s.missing ? '🌱 籌備中' : (countPages(s) ? '共 ' + countPages(s) + ' 個頁面' : '區塊首頁');
      wrap.appendChild(h('a', { class: 'card', href: routeHref(s.route) },
        '<span class="card-icon" aria-hidden="true">' + esc(s.icon) + '</span>' +
        '<span class="card-title">' + esc(s.title) + '</span>' +
        '<span class="card-desc">' + esc(s.desc || '') + '</span>' +
        '<span class="card-meta">' + meta + '</span>' +
        '<span class="card-go" aria-hidden="true">→</span>'));
    });
    return wrap;
  }

  function buildToc(article) {
    var heads = $$(':scope > h2, :scope > h3', article);
    if (heads.length < 3) return null;
    var aside = h('aside', { class: 'toc', 'aria-label': '本頁目錄' });
    var det = h('details');
    if (!mqNarrow.matches) det.open = true;
    det.appendChild(h('summary', null, '🍃 本頁目錄'));
    var ol = h('ol');
    heads.forEach(function (hd) {
      var a = h('a', { href: '#' + hd.id, class: hd.tagName === 'H3' ? 'lvl3' : 'lvl2' });
      a.textContent = hd.textContent;
      ol.appendChild(h('li')).appendChild(a);
    });
    det.appendChild(ol);
    aside.appendChild(det);
    if ('IntersectionObserver' in window) {
      var links = $$('a', ol);
      S.tocObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          links.forEach(function (l) { l.classList.toggle('active', l.getAttribute('href') === '#' + en.target.id); });
        });
      }, { rootMargin: '-70px 0px -70% 0px' });
      heads.forEach(function (hd) { S.tocObserver.observe(hd); });
    }
    return aside;
  }

  function pager(node) {
    var i = S.flat.indexOf(node);
    if (i < 0) return null;
    var nav = h('nav', { class: 'pager', 'aria-label': '上一頁／下一頁' });
    var prev = S.flat[i - 1], next = S.flat[i + 1];
    if (prev) nav.appendChild(h('a', { class: 'prev', href: routeHref(prev.route) }, '<span class="lbl">← 上一頁</span><span class="ttl">' + esc(prev.title) + '</span>'));
    if (next) nav.appendChild(h('a', { class: 'next', href: routeHref(next.route) }, '<span class="lbl">下一頁 →</span><span class="ttl">' + esc(next.title) + '</span>'));
    return nav;
  }

  function footer() {
    var f = h('footer', { class: 'site-foot' });
    f.innerHTML = '🌿 ' + esc(S.site.title || 'YTT 碩論') + (S.repo ? '　·　<a href="https://github.com/' + esc(S.repo) + '" target="_blank" rel="noopener">GitHub 原始檔</a>' : '') +
      '　·　內容以 Markdown 撰寫';
    return f;
  }

  function render() {
    var route = currentRoute();
    var node = route === '' ? S.byRoute[''] : findNode(route);
    var token = ++S.token;
    if (S.tocObserver) { S.tocObserver.disconnect(); S.tocObserver = null; }
    setNavActive(node);
    closeMobileNav();

    var load = node && node.file && !(node.kind === 'section' && node.missing) ? fetchText(node.file) : Promise.resolve(null);
    load.then(function (md) {
      if (token !== S.token) return;   // 使用者已經切到別頁
      var main = $('#main');
      main.innerHTML = '';
      var hasFile = md != null;

      var grid = h('div', { class: 'page-grid' });
      var col = h('div', { class: 'col-main' });
      col.appendChild(toolsBar(node, hasFile));

      var article = h('article', { class: 'prose wc', id: 'content' });
      if (hasFile) {
        article.appendChild(mdToFragment(md, node));
        if (!$('h1', article)) article.insertBefore(h('h1', null, esc(node.title)), article.firstChild);
      } else {
        if (node) article.appendChild(h('h1', null, esc(node.title)));
        article.appendChild(missingView(node, route));
      }
      if (node && node.kind === 'home') {
        var slot = $('[data-section-cards]', article);
        if (slot) { slot.innerHTML = ''; slot.appendChild(sectionCards()); }
        else article.appendChild(sectionCards());
      }
      var cl = childList(node);
      if (cl) article.appendChild(cl);
      col.appendChild(article);

      var pg = node ? pager(node) : null;
      if (pg) col.appendChild(pg);
      col.appendChild(footer());

      var toc = buildToc(article);
      grid.appendChild(col);
      if (toc) grid.appendChild(toc); else grid.classList.add('no-toc');
      main.appendChild(grid);

      document.title = (node && node.kind !== 'home' ? node.title + '｜' : '') + (S.site.title || 'YTT 碩論');
      var target = findAnchor(article, currentAnchor());
      if (target) setTimeout(function () { target.scrollIntoView({ block: 'start' }); }, 30);
      else window.scrollTo(0, 0);
    });
  }

  /* 頁內錨點（#標題、註腳）：不改變 hash 路由，只捲動 */
  function bindAnchors() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      var href = a.getAttribute('href');
      if (href === '#' || href.indexOf('#/') === 0) return;
      var id = href.slice(1);
      try { id = decodeURIComponent(id); } catch (err) { /* 保留 */ }
      var target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      var det = a.closest('.toc details');
      if (det && mqNarrow.matches) det.open = false;
    });
    // 點 details 以外的地方，關掉「新增子頁」說明
    document.addEventListener('click', function (e) {
      $$('details.addpage[open]').forEach(function (d) { if (!d.contains(e.target)) d.open = false; });
    });
  }

  function renderFatal(msg) {
    $('#main').innerHTML = '<div class="page-grid no-toc"><div class="col-main"><article class="prose wc"><div class="notice"><div class="big">🍂</div>' +
      '<h2>網站設定檔讀取失敗</h2><p>' + msg + '</p><p class="muted small">若是在自己電腦上直接雙擊 index.html 開啟，瀏覽器會擋住讀檔；請改用 tools\\serve.ps1 本機預覽，或上傳到 GitHub Pages 後再看。</p></div></article></div></div>';
    $('#navTree').innerHTML = '<p class="muted small">（無法載入目錄）</p>';
  }

  /* =========================================================
     啟動
     ========================================================= */
  function boot() {
    initThemePicker();
    initNavToggle();
    bindAnchors();
    fetchJSON('content/site.json').then(function (site) {
      S.site = site || {};
      S.repo = S.site.repo || '';
      S.branch = S.site.branch || 'main';
      if (S.site.title) $('#siteTitle').textContent = S.site.title;
      if (S.site.subtitle) $('#siteSubtitle').textContent = S.site.subtitle;
      if (!store.get(THEME_KEY) && S.site.defaultTheme) applyTheme(S.site.defaultTheme, false);
      return buildTree();
    }).then(function () {
      renderNav();
      window.addEventListener('hashchange', render);
      render();
    }).catch(function (err) {
      var msg = err && err.kind === 'json'
        ? '<code>content/site.json</code> 格式有誤：' + esc(err.message)
        : '找不到 <code>content/site.json</code>。';
      renderFatal(msg);
      if (window.console) console.error(err);
    });
  }

  /* 除錯用（瀏覽器主控台可呼叫），不影響網站運作 */
  window.YTT = { state: S, mdToFragment: mdToFragment, findNode: findNode };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
