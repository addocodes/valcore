(function () {
  'use strict';

  const META = window.VALCORE_DOCS || {
    version: '0.0.0',
    releaseDate: '',
    lastUpdated: 'unknown',
    repo: 'https://github.com/addocodes/valcore',
    npm: 'https://www.npmjs.com/package/valcore',
    icons: null,
  };

  const NAV_SECTIONS = window.VALCORE_NAV || [
    { title: 'Docs', items: [{ href: 'index.html', label: 'Overview' }] },
  ];

  const BASE = '';

  function getCurrentFile() {
    const path = window.location.pathname;
    const segments = path.split('/').filter(Boolean);
    return segments[segments.length - 1] || 'index.html';
  }

  /* Returns the full chain of file names from root to current, e.g.
     ['vue.html', 'vue-quasar.html'] so we can open the right group. */
  function currentTrail() {
    const file = getCurrentFile();
    const trail = { parent: null, child: file };
    for (const section of NAV_SECTIONS) {
      for (const item of section.items) {
        if (item.href === file) {
          trail.parent = null;
          return trail;
        }
        if (item.children) {
          for (const child of item.children) {
            if (child.href === file) {
              trail.parent = item.href;
              return trail;
            }
          }
        }
      }
    }
    return trail;
  }

  function buildHeader() {
    const badge = `<a href="${META.npm}" target="_blank" rel="noopener" class="version-badge" title="Current version on npm">v${META.version}</a>`;
    return `
      <header class="header">
        <button class="menu-toggle" aria-label="Menu">☰</button>
        <a href="${BASE}index.html" class="header-brand">
          <img class="logo-img" src="${BASE}assets/favicon-32x32.png" alt="" width="30" height="30"> Valcore
        </a>
        <nav class="header-nav">
          <a href="${BASE}quick-start.html">Quick start</a>
          <a href="${BASE}api.html">API</a>
          <a href="${BASE}mini.html">Mini</a>
          <a href="${BASE}json-schema.html">JSON Schema</a>
          <a href="${BASE}presets.html">Presets</a>
          <a href="${BASE}frameworks.html">Frameworks</a>
          <a href="${META.repo}" target="_blank" rel="noopener">GitHub</a>
          ${badge}
          <button class="theme-toggle" aria-label="Toggle dark mode" title="Toggle theme">☀</button>
        </nav>
      </header>
    `;
  }

  function renderItem(item, trail) {
    const isGroup = Array.isArray(item.children) && item.children.length > 0;
    const isActive = item.href === trail.child;
    const isParentOpen = trail.parent === item.href;

    if (!isGroup) {
      return `<li><a href="${BASE + item.href}"${isActive ? ' class="active"' : ''}>${item.label}</a></li>`;
    }

    const childrenHtml = item.children.map((child) => {
      const childActive = child.href === trail.child;
      return `<li><a href="${BASE + child.href}"${childActive ? ' class="active"' : ''}>${child.label}</a></li>`;
    }).join('');

    return `
      <li class="nav-group${isParentOpen ? ' open' : ''}">
        <div class="nav-group-header">
          <a href="${BASE + item.href}" class="nav-group-link${isActive ? ' active' : ''}">${item.label}</a>
          <button class="nav-group-toggle" aria-label="Toggle ${item.label} sub-items" aria-expanded="${isParentOpen}">▾</button>
        </div>
        <ul class="nav-group-children">${childrenHtml}</ul>
      </li>
    `;
  }

  function buildSidebar() {
    const trail = currentTrail();
    const sectionsHtml = NAV_SECTIONS.map((section) => {
      const items = section.items.map((item) => renderItem(item, trail)).join('');
      return `<h3>${section.title}</h3><ul>${items}</ul>`;
    }).join('');
    return `<aside class="sidebar">${sectionsHtml}</aside>`;
  }

  function wireGroupToggles() {
    document.querySelectorAll('.nav-group-toggle').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const group = btn.closest('.nav-group');
        const isOpen = group.classList.toggle('open');
        btn.setAttribute('aria-expanded', isOpen);
      });
    });
  }

  function injectLayout() {
    const main = document.querySelector('main.main');
    if (!main) return;

    const wrapper = document.createElement('div');
    wrapper.className = 'layout-wrapper';
    main.parentNode.insertBefore(wrapper, main);
    wrapper.appendChild(main);

    if (!document.querySelector('.sidebar')) {
      wrapper.insertAdjacentHTML('afterbegin', buildSidebar());
      wireGroupToggles();
    }

    if (!document.querySelector('.toc-sidebar')) {
      const toc = document.createElement('aside');
      toc.className = 'toc-sidebar';
      toc.innerHTML = '<h4>On this page</h4><ul id="toc-list"></ul>';
      wrapper.appendChild(toc);
      buildTOC();
    }
  }

  function buildTOC() {
    const content = document.querySelector('.main-inner');
    const tocList = document.getElementById('toc-list');
    if (!content || !tocList) return;

    const headings = content.querySelectorAll('h2, h3');
    const seen = new Set();
    headings.forEach((h) => {
      if (!h.id) h.id = h.textContent.trim().toLowerCase().replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '');
      let base = h.id;
      let n = 2;
      while (seen.has(h.id)) h.id = `${base}-${n++}`;
      seen.add(h.id);
      if (h.classList.contains('toc-skip')) return;
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = `#${h.id}`;
      a.textContent = h.textContent;
      a.className = h.tagName.toLowerCase() === 'h3' ? 'toc-h3' : 'toc-h2';
      li.appendChild(a);
      tocList.appendChild(li);
    });
    setupScrollSpy();
  }

  function setupScrollSpy() {
    const tocLinks = document.querySelectorAll('.toc-sidebar a');
    if (!tocLinks.length) return;
    const headings = Array.from(document.querySelectorAll('h2[id], h3[id]'));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            tocLinks.forEach((l) => l.classList.remove('active'));
            const active = document.querySelector(`.toc-sidebar a[href="#${entry.target.id}"]`);
            if (active) active.classList.add('active');
          }
        });
      },
      { rootMargin: '-10% 0px -80% 0px', threshold: 0 }
    );
    headings.forEach((h) => observer.observe(h));
  }

  function getFlatNavItems() {
    const flat = [];
    NAV_SECTIONS.forEach((s) => {
      s.items.forEach((i) => {
        flat.push(i);
        if (Array.isArray(i.children)) {
          i.children.forEach((c) => flat.push(c));
        }
      });
    });
    return flat;
  }

  function injectPageNavigation() {
    const currentFile = getCurrentFile();
    const flat = getFlatNavItems();
    const currentIndex = flat.findIndex((item) => item.href === currentFile);
    if (currentIndex === -1) return;

    const prev = currentIndex > 0 ? flat[currentIndex - 1] : null;
    const next = currentIndex < flat.length - 1 ? flat[currentIndex + 1] : null;
    if (!prev && !next) return;

    const nav = document.createElement('nav');
    nav.className = 'page-nav';
    nav.innerHTML += prev
      ? `<a href="${BASE + prev.href}" class="page-nav-item prev">
           <span class="page-nav-label">Previous</span>
           <span class="page-nav-title">${prev.label}</span>
         </a>`
      : '<div class="page-nav-spacer"></div>';
    nav.innerHTML += next
      ? `<a href="${BASE + next.href}" class="page-nav-item next">
           <span class="page-nav-label">Next</span>
           <span class="page-nav-title">${next.label}</span>
         </a>`
      : '<div class="page-nav-spacer"></div>';

    const footer = document.querySelector('footer.footer');
    if (footer) footer.parentNode.insertBefore(nav, footer);
    else document.querySelector('.main-inner')?.appendChild(nav);
  }

  function injectFavicons() {
    if (!META.icons) return;
    if (!document.querySelector('link[rel="manifest"]')) {
      const link = document.createElement('link');
      link.rel = 'manifest';
      link.href = BASE + META.icons.manifest;
      document.head.appendChild(link);
    }
    if (!document.querySelector('meta[name="theme-color"]')) {
      const theme = document.createElement('meta');
      theme.name = 'theme-color';
      theme.content = META.icons.themeColor;
      document.head.appendChild(theme);
    }
  }

  function buildFooterContent() {
    const released = META.releaseDate ? ` (${META.releaseDate})` : '';
    return `
      ISC License · © ${new Date().getFullYear()} Addo Constant ·
      <a href="${META.repo}">GitHub</a> ·
      <a href="${META.npm}">npm</a> ·
      <a href="${BASE}index.html">Docs</a> ·
      <span>v${META.version}${released}</span> ·
      <span class="last-updated">Last updated ${META.lastUpdated}</span>
    `;
  }

  function injectFooters() {
    const footers = document.querySelectorAll('footer.footer');
    const content = buildFooterContent();
    if (footers.length === 0) {
      const main = document.querySelector('main.main-inner');
      if (main) {
        const footer = document.createElement('footer');
        footer.className = 'footer';
        footer.innerHTML = `<p>${content}</p>`;
        main.appendChild(footer);
      }
      return;
    }
    footers.forEach((footer) => {
      let p = footer.querySelector('p');
      if (!p) { p = document.createElement('p'); footer.appendChild(p); }
      p.innerHTML = content;
    });
  }

  function injectLastUpdatedBanner() {
    if (document.body.dataset.showUpdated !== 'true') return;
    const h1 = document.querySelector('.main-inner > h1');
    if (!h1) return;
    if (h1.nextElementSibling?.classList.contains('last-updated-badge')) return;
    const badge = document.createElement('div');
    badge.className = 'last-updated-badge';
    badge.textContent = `Version ${META.version} · Last updated ${META.lastUpdated}`;
    h1.insertAdjacentElement('afterend', badge);
  }

  function wireMenuToggle() {
    const toggle = document.querySelector('.menu-toggle');
    const sidebar = document.querySelector('.sidebar');
    if (!toggle || !sidebar) return;
    toggle.addEventListener('click', () => sidebar.classList.toggle('open'));
    sidebar.addEventListener('click', (e) => {
      if (e.target.tagName === 'A' && window.innerWidth <= 1024) sidebar.classList.remove('open');
    });
  }

  function wireCopyButtons() {
    document.querySelectorAll('pre').forEach((pre) => {
      if (pre.querySelector('.copy-btn')) return;
      const btn = document.createElement('button');
      btn.className = 'copy-btn';
      btn.textContent = 'Copy';
      pre.appendChild(btn);
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const code = pre.querySelector('code')?.textContent || pre.textContent;
        try {
          await navigator.clipboard.writeText(code.trim());
          btn.textContent = 'Copied!';
          btn.classList.add('copied');
          setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('copied'); }, 1500);
        } catch {
          btn.textContent = 'Failed';
          setTimeout(() => (btn.textContent = 'Copy'), 1500);
        }
      });
    });
  }

  function wireAnchorScroll() {
    document.querySelectorAll('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href').slice(1);
        if (!id) return;
        const target = document.getElementById(id);
        if (target) {
          e.preventDefault();
          const y = target.getBoundingClientRect().top + window.scrollY - 80;
          window.scrollTo({ top: y, behavior: 'smooth' });
          history.replaceState(null, '', '#' + id);
        }
      });
    });
  }

  function wireCodeTabs() {
    document.querySelectorAll('.code-tabs').forEach((tabs) => {
      let pane = tabs.nextElementSibling;
      while (pane && !pane.classList.contains('code-tab-pane')) pane = pane.nextElementSibling;
      if (!pane) pane = tabs.parentElement.querySelector('.code-tab-pane');
      if (!pane) return;
      tabs.querySelectorAll('.code-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          const targetId = tab.dataset.target;
          if (!targetId) return;
          tabs.querySelectorAll('.code-tab').forEach((t) => t.classList.remove('active'));
          tab.classList.add('active');
          pane.querySelectorAll('.code-tab-content').forEach((c) => {
            c.classList.toggle('active', c.id === targetId);
          });
          const target = pane.querySelector('#' + CSS.escape(targetId));
          const code = target?.querySelector('code');
          if (code && window.__rehighlight) window.__rehighlight(code);
        });
      });
    });
  }

  let searchIndex = null;
  let searchDialog = null;

  async function buildSearchIndex() {
    if (searchIndex) return searchIndex;
    const raw = window.VALCORE_SEARCH || [];
    searchIndex = raw.map((e) => ({
      url: BASE + e.u,
      page: e.p,
      heading: e.h,
      excerpt: e.e,
    }));
    return searchIndex;
  }

  function setupSearch() {
    const btn = document.querySelector('.search-trigger');
    if (!btn) return;
    searchDialog = document.createElement('div');
    searchDialog.className = 'search-dialog';
    searchDialog.innerHTML = `
      <div class="search-dialog-inner">
        <input type="search" placeholder="Search the docs…" autocomplete="off" aria-label="Search">
        <div class="search-results"></div>
        <div class="search-hint">Press <kbd>Esc</kbd> to close</div>
      </div>
    `;
    document.body.appendChild(searchDialog);

    const input = searchDialog.querySelector('input');
    const results = searchDialog.querySelector('.search-results');

    function close() { searchDialog.classList.remove('open'); input.value = ''; results.innerHTML = ''; }
    function open() { searchDialog.classList.add('open'); input.focus(); }

    btn.addEventListener('click', open);
    searchDialog.addEventListener('click', (e) => { if (e.target === searchDialog) close(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && searchDialog.classList.contains('open')) close();
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); open(); }
    });

    input.addEventListener('input', async () => {
      const q = input.value.trim().toLowerCase();
      if (q.length < 2) { results.innerHTML = ''; return; }
      const index = await buildSearchIndex();
      const matches = index.filter((e) =>
        e.heading.toLowerCase().includes(q) ||
        (e.excerpt && e.excerpt.toLowerCase().includes(q))
      ).slice(0, 12);
      results.innerHTML = matches.length
        ? matches.map((m) => `
            <a href="${m.url}" class="search-result">
              <span class="search-page">${m.page}</span>
              <span class="search-heading">${m.heading}</span>
            </a>
          `).join('')
        : '<div class="search-empty">No results</div>';
    });
  }

  function wireThemeToggle() {
    const btn = document.querySelector('.theme-toggle');
    if (!btn) return;
    const stored = localStorage.getItem('valcore-theme');
    if (stored === 'light') document.documentElement.classList.add('light');
    btn.addEventListener('click', () => {
      const isLight = document.documentElement.classList.toggle('light');
      localStorage.setItem('valcore-theme', isLight ? 'light' : 'dark');
      btn.textContent = isLight ? '☾' : '☀';
    });
    btn.textContent = document.documentElement.classList.contains('light') ? '☾' : '☀';
  }

  function init() {
    injectLayout();
    injectFavicons();
    injectFooters();
    injectPageNavigation();
    injectLastUpdatedBanner();
    wireMenuToggle();
    wireCopyButtons();
    wireAnchorScroll();
    wireCodeTabs();
    wireThemeToggle();
    setupSearch();
    if (window.Highlighter && window.Highlighter.highlightAll) {
      window.Highlighter.highlightAll();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
