// ============================================================
// OUTPOST MEDIA — app.js (v2)
// Reads articles from 6 stream files and merges them into
// a single deduplicated array for rendering.
// ============================================================

// Merge all stream arrays into one deduplicated articles array
// (Some articles appear in multiple streams intentionally)
const articles = (() => {
  const all = [
    ...(typeof articles_reports    !== 'undefined' ? articles_reports    : []),
    ...(typeof articles_presscheck !== 'undefined' ? articles_presscheck : []),
    ...(typeof articles_atheism    !== 'undefined' ? articles_atheism    : []),
    ...(typeof articles_atlas      !== 'undefined' ? articles_atlas      : []),
    ...(typeof articles_concept    !== 'undefined' ? articles_concept    : []),
    ...(typeof articles_flashpoint !== 'undefined' ? articles_flashpoint : []),
  ];
  // Deduplicate by slug — first occurrence wins (also skips any empty slots)
  const seen = new Set();
  return all.filter(a => a && a.slug && (seen.has(a.slug) ? false : seen.add(a.slug)));
})();

const STREAM_PAGES = {
  reports: 'outpost-reports.html',
  presscheck: 'press-check.html',
  atheism: 'honest-atheism.html',
  briefs: 'outpost-briefs.html',
};

function primaryStream(article) {
  return Array.isArray(article.stream) ? article.stream[0] : article.stream;
}

function streamLabel(stream, briefType) {
  if (Array.isArray(stream)) stream = stream[0];
  if (stream === 'reports')    return 'Outpost Reports';
  if (stream === 'presscheck') return 'Press Check';
  if (stream === 'atheism')    return 'Honest Atheism';
  if (stream === 'briefs') {
    if (briefType === 'concept')    return 'Concept Files';
    if (briefType === 'atlas')      return 'Atlas Files';
    if (briefType === 'flashpoint') return 'Flashpoint Files';
    return 'Outpost Briefs';
  }
  return '';
}

function articleUrl(slug) {
  return `article.html?slug=${slug}`;
}

function escapeAttr(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

// Reading time (≈230 wpm), cached per article
function readingTime(article) {
  if (article._rt) return article._rt;
  const text = String(article.content || '').replace(/<[^>]+>/g, ' ');
  const words = text.split(/\s+/).filter(Boolean).length;
  article._rt = Math.max(1, Math.round(words / 230));
  return article._rt;
}

function thumbHtml(article, cls) {
  if (article.thumbnail) {
    return `<img src="${article.thumbnail}" alt="${escapeAttr(article.title)}" class="${cls}" loading="lazy" decoding="async">`;
  }
  return `<div class="article-card-thumb-placeholder"><img src="logo.png" alt=""></div>`;
}

// ── Date sort ────────────────────────────────────────────────

function byDateDesc(a, b) {
  return new Date(b.date) - new Date(a.date);
}

function isNew(article) {
  const d = new Date(article.date);
  return !isNaN(d) && (Date.now() - d.getTime()) < 1000 * 60 * 60 * 24 * 14;
}

// ── Article Card ─────────────────────────────────────────────

function buildArticleCard(article) {
  const url = articleUrl(article.slug);
  const label = streamLabel(article.stream, article.briefType);
  return `
    <a class="article-card reveal" href="${url}">
      <div class="article-card-media">${thumbHtml(article, 'article-card-thumb')}</div>
      <div class="article-card-body">
        <div class="article-card-meta">
          <span class="article-card-stream">${label}</span>
          <span class="dot"></span>
          <span class="article-card-date">${article.date}</span>
        </div>
        <div class="article-card-title">${article.title}</div>
        <div class="article-card-subtitle">${article.subtitle || ''}</div>
        <div class="article-card-read">${readingTime(article)} min read <span>→</span></div>
      </div>
    </a>`;
}

// ── Render grids ─────────────────────────────────────────────

function renderGrid(containerId, filtered, extraClass = '') {
  const el = document.getElementById(containerId);
  if (!el) return;
  if (!filtered.length) {
    el.innerHTML = '<div class="empty-state"><p>No articles yet. Check back soon.</p></div>';
    return;
  }
  el.innerHTML = `<div class="articles-grid ${extraClass}">${filtered.map(buildArticleCard).join('')}</div>`;
  observeReveals(el);
}

// ── Homepage ─────────────────────────────────────────────────

function buildFeatured(article) {
  const label = streamLabel(article.stream, article.briefType);
  return `
    <a class="featured-card reveal" href="${articleUrl(article.slug)}">
      <div class="featured-media">${article.thumbnail ? `<img src="${article.thumbnail}" alt="${escapeAttr(article.title)}" fetchpriority="high">` : ''}</div>
      <div class="featured-body">
        <div class="featured-kicker">
          ${isNew(article) ? '<span class="pill pill-new">New</span>' : '<span class="pill">Latest</span>'}
          <span class="pill">${label}</span>
        </div>
        <h2 class="featured-title">${article.title}</h2>
        ${article.subtitle ? `<p class="featured-sub">${article.subtitle}</p>` : ''}
        <div class="featured-meta"><span>${article.date}</span><span>·</span><span>${readingTime(article)} min read</span></div>
        <span class="featured-read">Read the essay <span>→</span></span>
      </div>
    </a>`;
}

function initHomepage() {
  const sorted = [...articles].sort(byDateDesc);
  const featuredEl = document.getElementById('featured-article');
  if (featuredEl && sorted[0]) {
    featuredEl.innerHTML = buildFeatured(sorted[0]);
    observeReveals(featuredEl);
  }
  renderGrid('recent-articles', sorted.slice(1, 7));

  // Article counts on stream cards
  document.querySelectorAll('.stream-card[data-stream]').forEach(card => {
    const n = articles.filter(a => articleInStream(a, card.dataset.stream)).length;
    const label = card.querySelector('.stream-card-label');
    if (label && n) label.insertAdjacentHTML('beforeend', `<span class="stream-card-count">${n} ${n === 1 ? 'piece' : 'pieces'}</span>`);
  });
}

// ── Stream pages ─────────────────────────────────────────────

function articleInStream(article, stream) {
  if (Array.isArray(article.stream)) return article.stream.includes(stream);
  return article.stream === stream;
}

function addHeaderCount(n) {
  const header = document.querySelector('.page-header');
  if (!header || header.querySelector('.page-header-count')) return;
  header.insertAdjacentHTML('beforeend', `<p class="page-header-count">${n} ${n === 1 ? 'article' : 'articles'}</p>`);
}

function initStreamPage(stream) {
  const filtered = articles.filter(a => articleInStream(a, stream)).sort(byDateDesc);
  addHeaderCount(filtered.length);
  renderGrid('stream-articles', filtered);
}

// ── Briefs page ──────────────────────────────────────────────

function initBriefsPage() {
  const tabs = document.querySelectorAll('.briefs-tab');
  const container = document.getElementById('briefs-articles');
  if (!container) return;

  addHeaderCount(articles.filter(a => a.stream === 'briefs').length);

  function showTab(type) {
    tabs.forEach(t => t.classList.toggle('active', t.dataset.type === type));
    const filtered = articles.filter(a => a.stream === 'briefs' && a.briefType === type).sort(byDateDesc);
    renderGrid('briefs-articles', filtered);
  }

  tabs.forEach(tab => tab.addEventListener('click', () => showTab(tab.dataset.type)));
  showTab('concept'); // default tab
}

// ── Article reader ───────────────────────────────────────────

function initArticleReader() {
  const params = new URLSearchParams(window.location.search);
  const slug = params.get('slug');
  const article = articles.find(a => a.slug === slug);

  const errorEl = document.getElementById('article-error');
  const contentEl = document.getElementById('article-content');

  if (!article) {
    if (errorEl) errorEl.style.display = 'block';
    if (contentEl) contentEl.style.display = 'none';
    return;
  }

  document.title = `${article.title} — Outpost Media`;
  setMeta('description', article.subtitle || article.title);

  const label = streamLabel(article.stream, article.briefType);
  const streamHref = STREAM_PAGES[primaryStream(article)] || 'all-articles.html';
  const substack = article.substackUrl
    ? `<a href="${article.substackUrl}" class="article-reader-substack" target="_blank" rel="noopener">View on Substack ↗</a>`
    : '';

  contentEl.innerHTML = `
    <header class="article-reader-header">
      <a class="article-reader-stream" href="${streamHref}">${label}</a>
      <h1 class="article-reader-title">${article.title}</h1>
      ${article.subtitle ? `<p class="article-reader-subtitle">${article.subtitle}</p>` : ''}
      <div class="article-reader-meta">
        <div class="byline">
          <span class="byline-avatar" aria-hidden="true"></span>
          <span><span class="byline-name article-reader-author">Sam Roberts</span>
          <span class="article-reader-date">${article.date} · ${readingTime(article)} min read</span></span>
        </div>
        <button class="btn-outline" id="btn-share" type="button">Share</button>
        ${substack}
      </div>
    </header>
    <div class="article-body">
      ${article.content}
    </div>
    <div class="article-footer">
      <div class="article-footer-label"><strong>Enjoyed this?</strong>Get new essays straight to your inbox, free.</div>
      <div class="article-footer-actions">
        <a href="https://outpostmedia.substack.com/subscribe" class="article-reader-substack" target="_blank" rel="noopener">Subscribe on Substack ↗</a>
        <button class="btn-outline" data-random type="button">Random article</button>
      </div>
    </div>`;

  // Share button: native share sheet on mobile, copy link elsewhere
  const share = document.getElementById('btn-share');
  if (share) share.addEventListener('click', async () => {
    const data = { title: article.title, text: article.subtitle || '', url: location.href };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(location.href);
      share.textContent = 'Link copied ✓';
      setTimeout(() => (share.textContent = 'Share'), 2000);
    } catch (e) { /* user cancelled */ }
  });

  // Related: same stream first, then anything recent
  const others = articles.filter(a => a.slug !== article.slug);
  const same = others.filter(a => articleInStream(a, primaryStream(article)) &&
    (primaryStream(article) !== 'briefs' || a.briefType === article.briefType)).sort(byDateDesc);
  const related = [...same, ...others.sort(byDateDesc)]
    .filter((a, i, arr) => arr.findIndex(b => b.slug === a.slug) === i)
    .slice(0, 3);
  const relEl = document.getElementById('related');
  if (relEl && related.length) {
    relEl.innerHTML = `
      <div class="section-head">
        <div><p class="section-label">Keep reading</p><h2 class="section-title">More from ${label}.</h2></div>
        <a href="${streamHref}" class="section-link">View all →</a>
      </div>
      <div class="articles-grid">${related.map(buildArticleCard).join('')}</div>`;
    observeReveals(relEl);
  }

  initProgressBar();
}

function setMeta(name, content) {
  let m = document.querySelector(`meta[name="${name}"]`);
  if (!m) { m = document.createElement('meta'); m.name = name; document.head.appendChild(m); }
  m.content = String(content).replace(/<[^>]+>/g, '');
}

function initProgressBar() {
  const bar = document.getElementById('progress-bar');
  const body = document.querySelector('.article-body');
  if (!bar || !body) return;
  const update = () => {
    const rect = body.getBoundingClientRect();
    const total = rect.height - window.innerHeight * 0.6;
    const p = Math.min(1, Math.max(0, -rect.top / (total || 1)));
    bar.style.transform = `scaleX(${p})`;
  };
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

// ── Random article ───────────────────────────────────────────

function goRandom(btn) {
  const current = new URLSearchParams(location.search).get('slug');
  const pool = articles.filter(a => a.slug !== current);
  const pick = pool[Math.floor(Math.random() * pool.length)];
  if (!pick) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (btn && !reduce) {
    btn.classList.add('rolling');
    setTimeout(() => (window.location.href = articleUrl(pick.slug)), 380);
  } else {
    window.location.href = articleUrl(pick.slug);
  }
}

function initRandomButtons() {
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-random]');
    if (!btn) return;
    e.preventDefault();
    goRandom(btn);
  });
}

// Floating random button: hides while scrolling down, returns on scroll up
function initFab() {
  const fab = document.getElementById('fab-random');
  if (!fab) return;
  let last = window.scrollY;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const nearBottom = window.innerHeight + y > document.body.scrollHeight - 160;
    if (nearBottom) fab.classList.remove('hide');
    else if (y > last + 6 && y > 300) fab.classList.add('hide');
    else if (y < last - 6) fab.classList.remove('hide');
    last = y;
  }, { passive: true });
}

// ── Search bar ───────────────────────────────────────────────

function initSearch() {
  const input = document.getElementById('nav-search-input');
  const dropdown = document.getElementById('search-dropdown');
  const nav = document.getElementById('site-nav');
  const toggle = document.getElementById('search-toggle');
  if (!input || !dropdown) return;

  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('search-open');
      document.body.classList.remove('menu-open');
      if (open) setTimeout(() => input.focus(), 50);
      else dropdown.classList.remove('open');
    });
  }

  function renderResults(query) {
    const q = query.trim().toLowerCase();
    if (!q) {
      dropdown.classList.remove('open');
      return;
    }
    const matches = articles.filter(a =>
      a.title.toLowerCase().includes(q) ||
      (a.subtitle || '').toLowerCase().includes(q)
    ).sort(byDateDesc).slice(0, 8);

    if (!matches.length) {
      dropdown.innerHTML = `<div class="search-no-results">No results for “${escapeAttr(query)}”</div>`;
    } else {
      dropdown.innerHTML = matches.map(a => {
        const label = streamLabel(a.stream, a.briefType);
        const thumb = a.thumbnail
          ? `<img src="${a.thumbnail}" class="search-result-thumb" alt="" loading="lazy">`
          : `<div class="search-result-thumb"></div>`;
        return `<a class="search-result" href="${articleUrl(a.slug)}">
          ${thumb}
          <div class="search-result-info">
            <div class="search-result-title">${a.title}</div>
            <div class="search-result-meta">${label} · ${a.date}</div>
          </div>
        </a>`;
      }).join('');
    }
    dropdown.classList.add('open');
  }

  input.addEventListener('input', () => renderResults(input.value));

  document.addEventListener('click', e => {
    if (!input.contains(e.target) && !dropdown.contains(e.target) && !(toggle && toggle.contains(e.target))) {
      dropdown.classList.remove('open');
    }
  });

  input.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      dropdown.classList.remove('open');
      if (nav) nav.classList.remove('search-open');
      input.blur();
    }
    if (e.key === 'Enter') {
      const first = dropdown.querySelector('.search-result');
      if (first) window.location.href = first.getAttribute('href');
    }
  });

  // "/" focuses search on desktop
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== input && !/input|textarea/i.test(document.activeElement.tagName)) {
      e.preventDefault();
      if (toggle && getComputedStyle(toggle).display !== 'none' && nav) nav.classList.add('search-open');
      input.focus();
    }
  });
}

// ── All Articles page ────────────────────────────────────────

function initAllArticlesPage() {
  const grid = document.getElementById('all-articles-grid');
  const filterBar = document.getElementById('all-articles-filters');
  if (!grid || !filterBar) return;

  function getStream(a) {
    if (a.stream === 'briefs') return a.briefType;
    return primaryStream(a);
  }

  const pool = [...articles].sort(byDateDesc);
  addHeaderCount(pool.length);

  function render(filter) {
    const filtered = filter === 'all' ? pool : pool.filter(a => getStream(a) === filter);
    renderGrid('all-articles-grid', filtered);
  }

  filterBar.addEventListener('click', e => {
    const btn = e.target.closest('.filter-btn');
    if (!btn) return;
    filterBar.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    btn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    render(btn.dataset.filter);
  });

  render('all');
}

// ── Nav ──────────────────────────────────────────────────────

function setActiveNav() {
  let path = window.location.pathname.split('/').pop() || 'index.html';
  if (path === 'article.html') {
    const a = articles.find(x => x.slug === new URLSearchParams(location.search).get('slug'));
    if (a) path = STREAM_PAGES[primaryStream(a)] || path;
  }
  document.querySelectorAll('.nav-links a, .mobile-menu a.mm-link').forEach(a => {
    const href = a.getAttribute('href').split('/').pop();
    a.classList.toggle('active', href === path);
  });
}

function initMobileNav() {
  const toggle = document.getElementById('nav-toggle');
  const nav = document.getElementById('site-nav');
  if (!toggle) return;
  toggle.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    toggle.setAttribute('aria-expanded', open);
    if (nav) nav.classList.remove('search-open');
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.body.classList.remove('menu-open');
  });
}

function initNavScroll() {
  const nav = document.getElementById('site-nav');
  if (!nav) return;
  const update = () => nav.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', update, { passive: true });
  update();
}

// ── Reveal on scroll ─────────────────────────────────────────

let revealObserver = null;
function observeReveals(root = document) {
  const els = root.querySelectorAll('.reveal:not(.in)');
  if (!('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('in')); return; }
  if (!revealObserver) {
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -40px 0px', threshold: 0.05 });
  }
  els.forEach((el, i) => {
    el.style.transitionDelay = `${Math.min(i % 6, 5) * 60}ms`;
    revealObserver.observe(el);
  });
}

// ── Init ─────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  setActiveNav();
  initMobileNav();
  initNavScroll();
  initRandomButtons();
  initFab();
  initSearch();
  document.querySelectorAll('[data-year]').forEach(el => (el.textContent = new Date().getFullYear()));

  const page = document.body.dataset.page;
  if (page === 'home')         initHomepage();
  if (page === 'reports')      initStreamPage('reports');
  if (page === 'presscheck')   initStreamPage('presscheck');
  if (page === 'atheism')      initStreamPage('atheism');
  if (page === 'briefs')       initBriefsPage();
  if (page === 'article')      initArticleReader();
  if (page === 'all-articles') initAllArticlesPage();

  observeReveals();
});
