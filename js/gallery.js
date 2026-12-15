// WARNING: this whole gallery layout code is vibe-coded and not checked, but it looks nice and works as intended :) 
(function () {
  'use strict';

  var lightbox = document.querySelector('[data-gallery-lightbox]');
  if (!lightbox || typeof lightbox.showModal !== 'function') return;

  var lightboxImage = lightbox.querySelector('[data-gallery-lightbox-image]');
  var caption = lightbox.querySelector('[data-gallery-lightbox-caption]');
  var originalLink = lightbox.querySelector('[data-gallery-original-link]');
  var closeButton = lightbox.querySelector('[data-gallery-close]');
  var previousButton = lightbox.querySelector('[data-gallery-previous]');
  var nextButton = lightbox.querySelector('[data-gallery-next]');
  var currentIndex = 0;
  var opener;
  var swipeStart;
  var activeItems = [];

  function initializeGallery(gallery) {
    var sourceItems = Array.from(gallery.querySelectorAll('[data-gallery-item]'));
    if (!sourceItems.length) return;

    var items = sourceItems;
    var rowElements = [];
    var galleryWidth = 0;
    var layoutFrame = 0;

    function getAspectRatio(item) {
      var image = item.querySelector('img');
      var width = Number(item.dataset.galleryWidth || image.getAttribute('width'));
      var height = Number(item.dataset.galleryHeight || image.getAttribute('height'));
      if (width && height) return width / height;

      return image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 0;
    }

    function sizeRow(row, rowElement, availableWidth, gap) {
      var ratioTotal = row.reduce(function (total, item) {
        return total + getAspectRatio(item);
      }, 0);
      var rowWidth = availableWidth - (gap * (row.length - 1));
      var rowHeight = rowWidth / ratioTotal;

      rowElement.style.gridTemplateColumns = row.map(function (item) {
        return 'minmax(0, ' + getAspectRatio(item) + 'fr)';
      }).join(' ');
      rowElement.style.height = rowHeight + 'px';

      row.forEach(function (item) {
        item.style.flexBasis = '';
        item.style.height = '100%';
        item.style.width = '100%';
      });
    }

    function buildBalancedRows(rowCount) {
      var rows = Array.from({ length: rowCount }, function () {
        return { items: [], ratioTotal: 0 };
      });
      var sortedItems = sourceItems.slice().sort(function (first, second) {
        return getAspectRatio(second) - getAspectRatio(first);
      });

      sortedItems.forEach(function (item) {
        var shortestRow = rows.reduce(function (shortest, row) {
          return row.ratioTotal < shortest.ratioTotal ? row : shortest;
        });

        shortestRow.items.push(item);
        shortestRow.ratioTotal += getAspectRatio(item);
      });

      return rows.map(function (row) { return row.items; });
    }

    function rowHeight(row, availableWidth, gap) {
      var ratioTotal = row.reduce(function (total, item) {
        return total + getAspectRatio(item);
      }, 0);
      return (availableWidth - (gap * (row.length - 1))) / ratioTotal;
    }

    function rowLayoutScore(rows, availableWidth, targetHeight, gap) {
      return rows.reduce(function (score, row) {
        var scaleDifference = Math.log(rowHeight(row, availableWidth, gap) / targetHeight);
        return score + (scaleDifference * scaleDifference);
      }, 0) / rows.length;
    }

    function chooseBalancedRows(availableWidth, targetHeight, gap) {
      var totalRatio = sourceItems.reduce(function (total, item) {
        return total + getAspectRatio(item);
      }, 0);
      var estimatedCount = Math.round(
        ((targetHeight * totalRatio) + (gap * items.length)) / (availableWidth + gap)
      );
      var minimumCount = Math.max(1, estimatedCount - 1);
      var maximumCount = Math.min(items.length, estimatedCount + 1);
      var bestRows;
      var bestScore = Infinity;

      for (var count = minimumCount; count <= maximumCount; count += 1) {
        var rows = buildBalancedRows(count);
        var score = rowLayoutScore(rows, availableWidth, targetHeight, gap);
        if (score < bestScore) {
          bestRows = rows;
          bestScore = score;
        }
      }

      return bestRows;
    }

    function layoutGallery() {
      var availableWidth = gallery.getBoundingClientRect().width;
      if (!availableWidth || items.some(function (item) { return !getAspectRatio(item); })) return;

      var styles = window.getComputedStyle(gallery);
      var gap = parseFloat(styles.columnGap) || 0;
      var targetHeight = Math.min(220, Math.max(130, availableWidth / 5));
      var rows = chooseBalancedRows(availableWidth, targetHeight, gap);

      // Keep thumbnails mounted when only their dimensions have changed.
      if (rows.length === rowElements.length && rows.every(function (row, index) {
        var children = rowElements[index].children;
        return row.length === children.length && row.every(function (item, position) {
          return item === children[position];
        });
      })) {
        rows.forEach(function (row, index) {
          sizeRow(row, rowElements[index], availableWidth, gap);
        });
        return;
      }

      var activeItem = lightbox.open && activeItems === items && items[currentIndex];
      items = rows.reduce(function (orderedItems, row) {
        return orderedItems.concat(row);
      }, []);
      if (activeItem) {
        activeItems = items;
        currentIndex = items.indexOf(activeItem);
        updateCaption();
      }
      var fragment = document.createDocumentFragment();

      rowElements = rows.map(function (row) {
        var rowElement = document.createElement('div');
        rowElement.className = 'gallery-row';
        row.forEach(function (item) {
          item.dataset.galleryIndex = items.indexOf(item);
          rowElement.appendChild(item);
        });
        sizeRow(row, rowElement, availableWidth, gap);
        fragment.appendChild(rowElement);
        return rowElement;
      });

      while (gallery.firstChild) gallery.removeChild(gallery.firstChild);
      gallery.appendChild(fragment);
    }

    function scheduleGalleryLayout() {
      if (layoutFrame) window.cancelAnimationFrame(layoutFrame);
      layoutFrame = window.requestAnimationFrame(function () {
        layoutFrame = 0;
        layoutGallery();
      });
    }

    if (!gallery.hasAttribute('data-gallery-fixed')) {
      items.forEach(function (item) {
        var image = item.querySelector('img');
        if (!image.complete) image.addEventListener('load', scheduleGalleryLayout);
      });

      if ('ResizeObserver' in window) {
        new ResizeObserver(function (entries) {
          var observedWidth = entries[0].contentRect.width;
          if (Math.abs(observedWidth - galleryWidth) < .25) return;
          galleryWidth = observedWidth;
          scheduleGalleryLayout();
        }).observe(gallery);
      } else {
        window.addEventListener('resize', scheduleGalleryLayout);
      }

      layoutGallery();
    }

    sourceItems.forEach(function (item) {
      item.addEventListener('click', function (event) {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openLightbox(items, item);
      });
    });
  }

  function showImage(index) {
    currentIndex = (index + activeItems.length) % activeItems.length;
    var item = activeItems[currentIndex];
    var thumbnail = item.querySelector('img');
    lightboxImage.src = item.dataset.galleryFull || item.href || thumbnail.currentSrc || thumbnail.src;
    lightboxImage.alt = thumbnail.alt;
    var original = item.dataset.galleryOriginal || item.href;
    if (original) {
      originalLink.href = original;
    } else {
      if (document.activeElement === originalLink) closeButton.focus();
      originalLink.removeAttribute('href');
    }
    originalLink.hidden = !original;
    updateCaption();
  }

  function updateCaption() {
    caption.textContent = (currentIndex + 1) + ' - ' + activeItems.length;
  }

  function openLightbox(items, item) {
    activeItems = items;
    opener = item;
    showImage(items.indexOf(item));
    lightbox.showModal();
    document.body.classList.add('gallery-is-open');
  }

  function closeLightbox() {
    swipeStart = undefined;
    lightbox.close();
    document.body.classList.remove('gallery-is-open');
    lightboxImage.removeAttribute('src');
    opener.focus();
  }

  closeButton.addEventListener('click', closeLightbox);
  previousButton.addEventListener('click', function () { showImage(currentIndex - 1); });
  nextButton.addEventListener('click', function () { showImage(currentIndex + 1); });

  lightbox.addEventListener('touchstart', function (event) {
    swipeStart = undefined;
    if (event.touches.length !== 1 || event.target.closest('button, a')) return;
    swipeStart = event.changedTouches[0];
  }, { passive: true });

  lightbox.addEventListener('touchcancel', function () { swipeStart = undefined; });

  lightbox.addEventListener('touchend', function (event) {
    if (!swipeStart) return;
    var start = swipeStart;
    swipeStart = undefined;
    var end = Array.from(event.changedTouches).find(function (touch) {
      return touch.identifier === start.identifier;
    });
    if (!end || event.touches.length) return;

    var dx = end.clientX - start.clientX;
    var dy = end.clientY - start.clientY;
    if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy) * 1.5) return;
    // A swipe on the backdrop should navigate, not trigger a backdrop click.
    if (event.cancelable) event.preventDefault();
    showImage(currentIndex + (dx < 0 ? 1 : -1));
  }, { passive: false });

  lightbox.addEventListener('click', function (event) {
    if (event.target === lightbox) closeLightbox();
  });

  lightbox.addEventListener('cancel', function (event) {
    event.preventDefault();
    closeLightbox();
  });

  lightbox.addEventListener('keydown', function (event) {
    if (event.key === 'ArrowLeft') showImage(currentIndex - 1);
    if (event.key === 'ArrowRight') showImage(currentIndex + 1);
  });

  document.querySelectorAll('[data-gallery]').forEach(initializeGallery);
}());
