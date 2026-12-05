/**
 * Valcore Documentation — shared JS.
 */
(function () {
  'use strict';

  /* ---------- anchor links on headings ---------- */
  function slugify(text) {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-');
  }

  document.querySelectorAll('.main h2, .main h3, .main h4').forEach((h) => {
    if (!h.id) h.id = slugify(h.textContent);
    if (h.querySelector('.header-anchor')) return;
    const a = document.createElement('a');
    a.href = '#' + h.id;
    a.className = 'header-anchor';
    a.textContent = '#';
    h.appendChild(a);
  });

  /* ---------- active TOC link on scroll ---------- */
  const tocLinks = Array.from(document.querySelectorAll('.toc a'));
  const headings = tocLinks
    .map((a) => {
      const id = a.getAttribute('href').slice(1);
      return document.getElementById(id);
    })
    .filter(Boolean);

  if (headings.length && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          tocLinks.forEach((a) => a.classList.remove('active'));
          const link = tocLinks.find(
            (a) => a.getAttribute('href') === '#' + entry.target.id
          );
          if (link) link.classList.add('active');
        });
      },
      { rootMargin: '-80px 0px -70% 0px' }
    );
    headings.forEach((h) => observer.observe(h));
  }

  /* ---------- copy code button ---------- */
  document.querySelectorAll('pre').forEach((pre) => {
    if (pre.dataset.noCopy) return;

    const btn = document.createElement('button');
    btn.textContent = 'Copy';
    btn.style.cssText =
      'position:absolute;top:8px;right:8px;padding:3px 8px;font-size:11px;' +
      'background:white;border:1px solid #e2e8f0;border-radius:4px;cursor:pointer;' +
      'color:#4a5568;font-family:inherit;opacity:0;transition:opacity .15s;';

    pre.style.position = 'relative';
    pre.appendChild(btn);

    pre.addEventListener('mouseenter', () => (btn.style.opacity = '1'));
    pre.addEventListener('mouseleave', () => (btn.style.opacity = '0'));

    btn.addEventListener('click', async () => {
      try {
        const text =
          pre.querySelector('code')?.textContent || pre.textContent || '';
        await navigator.clipboard.writeText(text);
        btn.textContent = 'Copied';
        setTimeout(() => (btn.textContent = 'Copy'), 1500);
      } catch {
        btn.textContent = 'Failed';
        setTimeout(() => (btn.textContent = 'Copy'), 1500);
      }
    });
  });

  /* ---------- client-side search ---------- */
  const searchInput = document.getElementById('docs-search');

  if (searchInput) {
    const index = [];

    document.querySelectorAll('.main h2, .main h3').forEach((h) => {
      const id = h.id;
      const text = h.textContent.replace('#', '').trim();
      let content = '';
      let node = h.nextElementSibling;
      while (node && node.tagName !== 'H2' && node.tagName !== 'H3') {
        content += ' ' + node.textContent;
        node = node.nextElementSibling;
      }
      index.push({ id, text, content: content.trim().toLowerCase() });
    });

    const resultsEl = document.createElement('div');
    resultsEl.style.cssText =
      'position:absolute;top:100%;left:0;right:0;background:white;border:1px solid #e2e8f0;' +
      'border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.08);margin-top:4px;' +
      'max-height:320px;overflow-y:auto;z-index:200;display:none;';
    searchInput.parentElement.appendChild(resultsEl);

    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim().toLowerCase();
      if (q.length < 2) {
        resultsEl.style.display = 'none';
        return;
      }
      const matches = index
        .filter(
          (item) =>
            item.text.toLowerCase().includes(q) || item.content.includes(q)
        )
        .slice(0, 12);

      if (!matches.length) {
        resultsEl.innerHTML =
          '<div style="padding:12px 16px;color:#718096;font-size:13px;">No results</div>';
        resultsEl.style.display = 'block';
        return;
      }

      resultsEl.innerHTML = matches
        .map(
          (m) =>
            `<a href="#${m.id}" style="display:block;padding:10px 16px;border-bottom:1px solid #eef2f8;color:#1a2233;font-size:14px;text-decoration:none;">${m.text}</a>`
        )
        .join('');
      resultsEl.style.display = 'block';
    });

    document.addEventListener('click', (e) => {
      if (!searchInput.parentElement.contains(e.target)) {
        resultsEl.style.display = 'none';
      }
    });

    resultsEl.addEventListener('click', () => {
      resultsEl.style.display = 'none';
      searchInput.value = '';
    });
  }

  /* ---------- auto-updating copyright year ---------- */
  const yearEl = document.getElementById('copyright-year');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }
})();
