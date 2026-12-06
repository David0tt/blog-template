(function () {
  'use strict';

  var menuToggle = document.querySelector('.menu-toggle');
  var navigation = document.querySelector('#site-navigation');
  var themeToggle = document.querySelector('.theme-toggle');
  var searchToggle = document.querySelector('.search-toggle');
  var overlay = document.querySelector('#site-search');
  var closeButton = document.querySelector('.search-close');
  var input = document.querySelector('#search-input');
  var results = document.querySelector('#search-results');
  var searchEntries;
  var searchUnavailable = false;
  var pageIndexRequest;
  var lastFocusedElement;

  function updateThemeToggle() {
    if (!themeToggle) return;
    var isDark = document.documentElement.dataset.theme === 'dark';
    var nextTheme = isDark ? 'light' : 'dark';
    themeToggle.setAttribute('aria-label', 'Switch to ' + nextTheme + ' mode');
    themeToggle.setAttribute('title', 'Switch to ' + nextTheme + ' mode');
    themeToggle.querySelector('use').setAttribute('href', isDark ? '#icon-sun-fill' : '#icon-moon-stars-fill');
  }

  if (themeToggle) {
    updateThemeToggle();
    themeToggle.addEventListener('click', function () {
      var theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = theme;
      try { localStorage.setItem('theme', theme); } catch (error) { /* Storage may be unavailable. */ }
      updateThemeToggle();
    });
  }

  if (menuToggle && navigation) {
    menuToggle.addEventListener('click', function () {
      var expanded = navigation.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', expanded);
    });

    document.addEventListener('click', function (event) {
      if (!navigation.classList.contains('is-open')) return;
      if (navigation.contains(event.target) || menuToggle.contains(event.target)) return;
      navigation.classList.remove('is-open');
      menuToggle.setAttribute('aria-expanded', 'false');
    });
  }

  var postContent = document.querySelector('.post-content');
  var tableOfContents = document.querySelector('.post-toc');
  var tocList = document.querySelector('.post-toc-list');

  if (postContent && tableOfContents && tocList) {
    var headings = postContent.querySelectorAll('h1, h2, h3');
    var usedIds = {};

    headings.forEach(function (heading) {
      var baseId = heading.id || heading.textContent.trim().toLowerCase()
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'section';
      var id = baseId;
      var suffix = 2;

      while (usedIds[id] || (document.getElementById(id) && document.getElementById(id) !== heading)) {
        id = baseId + '-' + suffix;
        suffix += 1;
      }

      heading.id = id;
      usedIds[id] = true;

      var item = document.createElement('li');
      var link = document.createElement('a');
      item.className = 'toc-level-' + heading.tagName.slice(1);
      link.href = '#' + encodeURIComponent(id);
      link.textContent = heading.textContent;
      item.appendChild(link);
      tocList.appendChild(item);
    });

    if (headings.length) tableOfContents.hidden = false;
  }

  if (!searchToggle || !overlay || !closeButton || !input || !results) return;

  function closeSearch() {
    overlay.classList.remove('is-open');
    document.body.classList.remove('search-is-open');
    input.value = '';
    results.replaceChildren();
    if (lastFocusedElement) lastFocusedElement.focus();
  }

  searchToggle.addEventListener('click', function () {
    lastFocusedElement = document.activeElement;
    overlay.classList.add('is-open');
    document.body.classList.add('search-is-open');
    input.focus();
    if (!pageIndexRequest) pageIndexRequest = loadSearchIndex();
  });
  closeButton.addEventListener('click', closeSearch);
  overlay.addEventListener('click', function (event) {
    if (event.target === overlay) closeSearch();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeSearch();
  });

  function renderSearchResults() {
    var query = input.value.trim().toLowerCase();
    results.replaceChildren();
    if (!query) return;
    if (!searchEntries) {
      results.textContent = searchUnavailable ? 'Search is unavailable.' : 'Loading search…';
      return;
    }
    var matches = searchEntries.filter(function (entry) {
      return entry.title.toLowerCase().includes(query) || entry.body.includes(query) || entry.tags.includes(query);
    });

    matches.forEach(function (entry) {
      var item = document.createElement('li');
      var link = document.createElement('a');
      var excerpt = document.createElement('p');
      link.href = entry.url;
      link.textContent = entry.title;
      var index = entry.body.indexOf(query);
      var start = Math.max(0, index - 60);
      var end = Math.max(start + 180, index + query.length);
      excerpt.textContent = (start ? '…' : '') + entry.content.slice(start, end).trim() + (end < entry.content.length ? '…' : '');
      item.append(link);
      if (excerpt.textContent) item.append(excerpt);
      results.append(item);
    });

    if (!matches.length) results.textContent = 'No results found.';
  }

  function normalizeText(text) {
    return text.replace(/\s+/g, ' ').trim();
  }

  // On first opening search, the browser loads the post index and fetches and
  // indexes all searchable standalone pages. This is not a performance issue
  // at the site's current size. Revisit this approach if the site grows enough
  // to make the initial search load noticeably slow.
  async function loadSearchIndex() {
    try {
      var response = await fetch(window.siteSearchUrl, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('Search index request failed');
      var entries = await response.json();
      var decoder = document.createElement('textarea');
      function decodeText(text) {
        // Decode references without interpreting literal markup.
        decoder.innerHTML = String(text).replace(/</g, '&lt;');
        return normalizeText(decoder.value);
      }
      async function prepareEntry(entry) {
        var title = decodeText(entry.title);
        var content = '';
        if (typeof entry.content === 'string') {
          content = decodeText(entry.content);
        } else {
          // Read the published HTML, never a page's unrendered Liquid source.
          try {
            var url = new URL(entry.url, window.location.href);
            if (url.origin !== window.location.origin) return null;
            var response = await fetch(url, { mode: 'same-origin' });
            if (response.ok) {
              var template = document.createElement('template');
              template.innerHTML = await response.text();
              var fragment = template.content;
              fragment.querySelectorAll('script, style, aside, [hidden], [aria-hidden="true"]').forEach(function (element) {
                element.remove();
              });
              var heading = fragment.querySelector('.site-heading h1');
              if (heading) title = normalizeText(heading.textContent);
              var regions = fragment.querySelectorAll('.site-heading .subheading, main');
              content = normalizeText(Array.from(regions, function (region) {
                region.querySelectorAll('p, li, h1, h2, h3, h4, h5, h6, br, time, button, td, th').forEach(function (element) {
                  element.after(' ');
                });
                return region.textContent;
              }).join(' '));
            }
          } catch (error) { /* Still allow title matches if a single page cannot be fetched. */ }
        }
        var tags = Array.isArray(entry.tags) ? entry.tags.join(' ') : '';
        return { title: title, content: content, url: entry.url, body: content.toLowerCase(), tags: tags.toLowerCase() };
      }
      searchEntries = await Promise.all(entries.map(prepareEntry));
      searchEntries = searchEntries.filter(Boolean);
    } catch (error) {
      searchUnavailable = true;
    }
    renderSearchResults();
  }

  input.addEventListener('input', renderSearchResults);
}());
