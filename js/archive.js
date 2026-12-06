(function () {
  'use strict';

  var archive = document.querySelector('[data-archive]');
  if (!archive) return;

  var buttons = Array.from(document.querySelectorAll('.archive-tag'));
  var clearButton = archive.querySelector('.archive-clear');
  var groups = archive.querySelector('.archive-groups');
  var results = archive.querySelector('.archive-results');
  var posts = Array.from(results.querySelectorAll('[data-post-tags]'));
  var emptyMessage = archive.querySelector('.archive-empty');
  var selectedTags = new Set();

  function updateUrl() {
    var url = new URL(window.location.href);
    url.searchParams.delete('tag');
    selectedTags.forEach(function (tag) { url.searchParams.append('tag', tag); });
    url.hash = '';
    history.replaceState(null, '', url.pathname + url.search);
  }

  function updateArchive() {
    buttons.forEach(function (button) {
      button.setAttribute('aria-pressed', selectedTags.has(button.dataset.tag).toString());
    });

    if (!selectedTags.size) {
      groups.hidden = false;
      results.hidden = true;
      clearButton.hidden = true;
      return;
    }

    var visibleCount = 0;
    posts.forEach(function (post) {
      var postTags = new Set(post.dataset.postTags.split('|'));
      var matches = Array.from(selectedTags).every(function (tag) { return postTags.has(tag); });
      post.hidden = !matches;
      if (matches) visibleCount += 1;
    });

    groups.hidden = true;
    results.hidden = false;
    clearButton.hidden = false;
    emptyMessage.hidden = visibleCount !== 0;
  }

  function selectTag(tag) {
    var button = buttons.find(function (item) { return item.dataset.tag === tag; });
    if (button) selectedTags.add(button.dataset.tag);
  }

  buttons.forEach(function (button) {
    button.addEventListener('click', function () {
      if (selectedTags.has(button.dataset.tag)) selectedTags.delete(button.dataset.tag);
      else selectedTags.add(button.dataset.tag);
      updateUrl();
      updateArchive();
    });
  });

  clearButton.addEventListener('click', function () {
    selectedTags.clear();
    updateUrl();
    updateArchive();
  });

  new URLSearchParams(window.location.search).getAll('tag').forEach(selectTag);
  if (window.location.hash) {
    var slug = decodeURIComponent(window.location.hash.slice(1));
    var hashButton = buttons.find(function (button) { return button.dataset.tagSlug === slug; });
    if (hashButton) selectedTags.add(hashButton.dataset.tag);
  }
  if (window.location.hash) updateUrl();
  updateArchive();
}());
