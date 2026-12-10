// カテゴリメタデータ・知識カード・共通UI部品
import { el, createShortcutCombo, createSvgIcon, dedupeInputsForDisplay } from '../keycaps.js';

export const CATEGORY_META = {
  keyboard:    { accent: '#2563EB', tint: 'rgba(37,99,235,0.11)', icon: 'M3 6h18v12H3z M7 10h.01 M11 10h.01 M15 10h.01 M7 14h10' },
  mouse:       { accent: '#0891B2', tint: 'rgba(8,145,178,0.11)', icon: 'M12 3a6 6 0 0 0-6 6v6a6 6 0 0 0 12 0V9a6 6 0 0 0-6-6z M12 7v4' },
  windows:     { accent: '#1D4ED8', tint: 'rgba(29,78,216,0.11)', icon: 'M3 4h8v7H3z M13 4h8v7h-8z M3 13h8v7H3z M13 13h8v7h-8z' },
  files:       { accent: '#D97706', tint: 'rgba(217,119,6,0.11)', icon: 'M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z' },
  system:      { accent: '#475569', tint: 'rgba(71,85,105,0.12)', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9' },
  access:      { accent: '#0D9488', tint: 'rgba(13,148,136,0.11)', icon: 'M12 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z M5 9h14 M12 9v11 M9 20l3-5 3 5' },
  browser:     { accent: '#0284C7', tint: 'rgba(2,132,199,0.11)', icon: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M2 12h20 M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z' },
  ime:         { accent: '#E11D48', tint: 'rgba(225,29,72,0.10)', icon: 'M4 5h12 M10 5v2c0 4.4-2.5 8-6 10 M7 10c1.5 2.5 4 4.5 7 5.5 M14 19l3-8 3 8 M15 16h4' },
  office:      { accent: '#EA580C', tint: 'rgba(234,88,12,0.11)', icon: 'M4 4h16v16H4z M8 8h8 M8 12h8 M8 16h5' },
  word:        { accent: '#2563EB', tint: 'rgba(37,99,235,0.11)', icon: 'M6 3h9l4 4v14H6z M9 12l1.5 5 1.5-4 1.5 4 1.5-5' },
  excel:       { accent: '#059669', tint: 'rgba(5,150,105,0.11)', icon: 'M4 4h16v16H4z M4 10h16 M4 16h16 M10 4v16' },
  powerpoint:  { accent: '#DC2626', tint: 'rgba(220,38,38,0.10)', icon: 'M3 5h18v11H3z M12 16v4 M8 20h8 M8 10h4 M8 13h8' },
  outlook:     { accent: '#0369A1', tint: 'rgba(3,105,161,0.11)', icon: 'M3 6h18v12H3z M3 6l9 7 9-7' },
  development: { accent: '#7C3AED', tint: 'rgba(124,58,237,0.11)', icon: 'M8 9l-4 3 4 3 M16 9l4 3-4 3 M13 6l-2 12' },
  utilities:   { accent: '#CA8A04', tint: 'rgba(202,138,4,0.12)', icon: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z' },
  creation:    { accent: '#DB2777', tint: 'rgba(219,39,119,0.11)', icon: 'M12 2l9 5v10l-9 5-9-5V7l9-5z M12 12l9-5 M12 12v10 M12 12L3 7' }
};

export function getCategoryMeta(categoryId) {
  return CATEGORY_META[categoryId] || {
    accent: '#2563EB',
    tint: 'rgba(37,99,235,0.11)',
    icon: 'M4 6h16 M4 12h16 M4 18h16'
  };
}

export const STATUS_LABELS = {
  unseen: '未学習',
  learning: '練習中',
  mastered: '習得済み'
};

export const LEVEL_LABELS = {
  1: '基本',
  2: '応用',
  3: '上級'
};

export function createEntryCard({
  entry,
  db,
  store,
  onOpen,
  matchReason = '',
  compact = false,
  highlight = false
}) {
  const cat = db.categoryMap.get(entry.category_id);
  const meta = getCategoryMeta(entry.category_id);
  const itemState = store.getItem(entry.id);

  const card = el('article', {
    class: [
      'entry-card',
      compact ? 'entry-card-compact' : '',
      itemState.status === 'mastered' ? 'is-mastered' : '',
      itemState.status === 'learning' ? 'is-learning' : '',
      highlight ? 'is-focused' : ''
    ].filter(Boolean).join(' '),
    tabindex: '0',
    role: 'button',
    'aria-label': `${entry.title} の詳細を開く`,
    dataset: { entryId: entry.id },
    onClick: (ev) => {
      if (ev.target.closest('button')) return;
      onOpen(entry.id);
    },
    onKeydown: (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        onOpen(entry.id);
      }
    }
  });
  card.style.setProperty('--cat-accent', meta.accent);
  card.style.setProperty('--cat-tint', meta.tint);

  // Top meta row
  const topRow = el('div', { class: 'entry-card-top' }, [
    el('span', { class: 'cat-pill' }, [
      el('span', { class: 'cat-dot' }),
      el('span', { text: cat?.label || entry.category_id })
    ]),
    el('div', { class: 'entry-card-badges' }, [
      matchReason ? el('span', { class: 'match-pill', text: matchReason }) : null,
      el('span', { class: `level-pill level-${entry.level}`, text: LEVEL_LABELS[entry.level] || `Lv.${entry.level}` }),
      itemState.status !== 'unseen'
        ? el('span', { class: `status-pill status-${itemState.status}`, text: STATUS_LABELS[itemState.status] })
        : null,
      el('button', {
        type: 'button',
        class: `icon-star-btn ${itemState.favorite ? 'is-active' : ''}`,
        'aria-label': itemState.favorite ? 'お気に入りを解除' : 'お気に入りに追加',
        title: itemState.favorite ? 'お気に入り解除' : 'お気に入り登録',
        onClick: (ev) => {
          ev.stopPropagation();
          const active = store.toggleFavorite(entry.id);
          ev.currentTarget.classList.toggle('is-active', active);
          ev.currentTarget.textContent = active ? '★' : '☆';
        },
        text: itemState.favorite ? '★' : '☆'
      })
    ])
  ]);

  // Title
  const titleEl = el('h3', { class: 'entry-card-title', text: entry.title });

  // Shortcut keycaps strip
  const displayInputs = dedupeInputsForDisplay(entry.inputs);
  const inputsRow = displayInputs.length > 0
    ? el('div', { class: 'entry-card-inputs' },
        displayInputs.slice(0, 3).map((inp) => createShortcutCombo(inp, compact ? 'sm' : 'md'))
      )
    : null;

  // Description
  const descEl = compact
    ? null
    : el('p', { class: 'entry-card-desc', text: entry.description });

  // Footer tags (products + related count)
  const footerEl = compact
    ? null
    : el('div', { class: 'entry-card-foot' }, [
        el('div', { class: 'product-tags' },
          (entry.environment?.products || []).slice(0, 3).map((p) =>
            el('span', { class: 'product-tag', text: p.label })
          )
        ),
        entry.related_ids?.length
          ? el('span', { class: 'related-hint', text: `関連 ${entry.related_ids.length}` })
          : null
      ]);

  card.appendChild(topRow);
  card.appendChild(titleEl);
  if (inputsRow) card.appendChild(inputsRow);
  if (descEl) card.appendChild(descEl);
  if (footerEl) card.appendChild(footerEl);

  return card;
}

let toastTimer = null;
export function showToast(message, tone = 'info') {
  let host = document.getElementById('toast-host');
  if (!host) {
    host = el('div', { id: 'toast-host', class: 'toast-host', role: 'status', 'aria-live': 'polite' });
    document.body.appendChild(host);
  }
  host.textContent = message;
  host.className = `toast-host toast-${tone} is-visible`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    host.classList.remove('is-visible');
  }, 2600);
}

export function createCategoryIcon(categoryId, size = 20) {
  const meta = getCategoryMeta(categoryId);
  return createSvgIcon(meta.icon.split(' ').length > 1 ? meta.icon : meta.icon, size);
}
