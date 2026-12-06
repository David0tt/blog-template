(() => {
  const content = document.querySelector('[data-likes-content]');
  if (!content) return;

  const previewLimit = 5;
  const mobile = window.matchMedia('(max-width: 767px)');
  const groups = [];
  const elements = [...content.children];
  let group;
  for (let i = 0; i < elements.length; i++) {
    const heading = elements[i];
    if (!heading.matches('h2')) {
      group = undefined;
      continue;
    }
    const lists = [];
    let subheading;
    let next = i + 1;
    while (next < elements.length) {
      const element = elements[next];
      if (element.matches('ul')) {
        lists.push({ list: element, subheading });
      } else if (element.matches('h3') && elements[next + 1]?.matches('ul')) {
        subheading = element;
      } else {
        break;
      }
      next++;
    }
    if (!lists.length) {
      group = undefined;
      continue;
    }
    if (!group) {
      group = [];
      groups.push(group);
    }
    group.push([heading, lists]);
    i = next - 1;
  }
  let active;
  groups.forEach((group, groupIndex) => {
    const grid = document.createElement('div');
    grid.className = 'likes-tiles';
    group[0][0].before(grid);
    const cards = group.map(([heading, lists], index) => {
      const tile = document.createElement('section');
      tile.className = 'likes-tile';
      const body = document.createElement('div');
      body.className = 'likes-tile-body';
      body.id = `likes-body-${groupIndex}-${index}`;
      const toggle = document.createElement('button');
      const mark = document.createElement('span');
      toggle.type = 'button';
      toggle.className = 'likes-tile-toggle';
      toggle.setAttribute('aria-controls', body.id);
      mark.className = 'likes-tile-mark';
      mark.setAttribute('aria-hidden', 'true');
      toggle.append(...heading.childNodes, mark);
      heading.append(toggle);
      const previewBlocks = new Set();
      const overflowRows = [];
      let rowCount = 0;
      lists.forEach(({ list, subheading }) => {
        if (subheading && subheading.parentNode !== body) body.append(subheading);
        body.append(list);
        for (const row of list.children) {
          if (rowCount++ < previewLimit) {
            previewBlocks.add(list);
            if (subheading) previewBlocks.add(subheading);
          } else {
            overflowRows.push(row);
          }
        }
      });
      const overflowBlocks = [...body.children].filter((block) => !previewBlocks.has(block));
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'likes-tile-more';
      more.textContent = `Show ${overflowRows.length} more`;
      more.setAttribute('aria-controls', body.id);
      tile.append(heading, body, more);
      grid.append(tile);

      const card = { tile, toggle, render(open) {
        tile.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', String(open));
        mark.textContent = open ? '−' : '+';
        overflowRows.forEach((row) => { row.hidden = !open; });
        overflowBlocks.forEach((block) => { block.hidden = !open; });
        more.hidden = open || overflowRows.length === 0;
      } };
      toggle.addEventListener('click', () => change(card, active !== card));
      more.addEventListener('click', () => change(card, true));
      tile.addEventListener('click', (event) => {
        if (active !== card && !event.target.closest('a, button') && !window.getSelection()?.toString()) {
          change(card, true);
        }
      });
      card.render(false);
      return card;
    });
    cards.forEach((card) => { card.originalNext = card.tile.nextElementSibling; });
  });

  function position(card) {
    const { tile, originalNext } = card;
    if (mobile.matches) {
      if (tile.nextElementSibling !== originalNext) tile.parentNode.insertBefore(tile, originalNext);
    } else if (tile.previousElementSibling) {
      // Move the real DOM node so keyboard order follows the visual order.
      tile.parentNode.prepend(tile);
    }
  }

  mobile.addEventListener('change', () => {
    if (!active) return;
    const focused = document.activeElement;
    position(active);
    if (active.tile.contains(focused)) focused.focus({ preventScroll: true });
  });

  function change(card, open) {
    // Closing an earlier tile can move the newly selected heading upward.
    const keepInView = mobile.matches && open && active && active !== card &&
      (active.tile.compareDocumentPosition(card.tile) & Node.DOCUMENT_POSITION_FOLLOWING);
    const top = keepInView ? card.toggle.getBoundingClientRect().top : 0;
    if (active) {
      const { tile, originalNext } = active;
      active.render(false);
      if (tile.nextElementSibling !== originalNext) tile.parentNode.insertBefore(tile, originalNext);
      active = undefined;
    }
    if (open) {
      card.render(true);
      position(card);
      active = card;
    }
    if (keepInView) window.scrollBy({ top: card.toggle.getBoundingClientRect().top - top, behavior: 'instant' });
    card.toggle.focus({ preventScroll: true });
  }
})();
