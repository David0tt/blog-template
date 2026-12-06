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
  var posts = [];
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
  });
  closeButton.addEventListener('click', closeSearch);
  overlay.addEventListener('click', function (event) {
    if (event.target === overlay) closeSearch();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeSearch();
  });

  fetch(window.siteSearchUrl, { headers: { Accept: 'application/json' } })
    .then(function (response) { return response.json(); })
    .then(function (data) { posts = data; })
    .catch(function () { results.textContent = 'Search is unavailable.'; });

  input.addEventListener('input', function () {
    var query = input.value.trim().toLowerCase();
    results.replaceChildren();
    if (!query) return;
    var matches = posts.filter(function (post) {
      var tags = Array.isArray(post.tags) ? post.tags.join(' ') : '';
      return [post.title, post.content, tags].join(' ').toLowerCase().includes(query);
    }).slice(0, 20);

    matches.forEach(function (post) {
      var item = document.createElement('li');
      var link = document.createElement('a');
      var excerpt = document.createElement('p');
      link.href = post.url;
      link.textContent = post.title;
      excerpt.textContent = post.content.slice(0, 180);
      item.append(link, excerpt);
      results.append(item);
    });

    if (!matches.length) results.textContent = 'No posts found.';
  });
}());
