// 16分野カテゴリ別知識閲覧ビュー
import { el, clearNode } from '../keycaps.js';
import { getCategoryMeta, createCategoryIcon, createEntryCard, LEVEL_LABELS } from './components.js';

export class CategoriesView {
  constructor({ db, store, onOpenDetail }) {
    this.db = db;
    this.store = store;
    this.onOpenDetail = onOpenDetail;
    this.selectedCategoryId = null;
    this.levelFilter = '';
    this.statusFilter = '';
    this.root = null;
  }

  openCategory(categoryId) {
    this.selectedCategoryId = categoryId;
    this.levelFilter = '';
    this.statusFilter = '';
    if (this.root) this.render(this.root);
  }

  render(container) {
    this.root = container;
    clearNode(container);

    if (this.selectedCategoryId) {
      this._renderCategoryDetail(container, this.selectedCategoryId);
    } else {
      this._renderCategoryGrid(container);
    }
  }

  _renderCategoryGrid(container) {
    container.appendChild(
      el('section', { class: 'view-header' }, [
        el('div', {}, [
          el('div', { class: 'search-kicker', text: 'FIELD INDEX // 16分野の体系図鑑' }),
          el('h1', { class: 'page-title', text: '分野別ライブラリ' }),
          el('p', {
            class: 'page-subtitle',
            text: `${this.db.taxonomy.categories.length}分野・全${this.db.entries.length}項目を体系的に閲覧できます。`
          })
        ])
      ])
    );

    const grid = el('div', { class: 'category-map-grid' });

    for (const cat of this.db.taxonomy.categories) {
      const entries = this.db.entriesByCategory.get(cat.id) || [];
      const mastered = entries.filter((e) => this.store.getItem(e.id).status === 'mastered').length;
      const learning = entries.filter((e) => this.store.getItem(e.id).status === 'learning').length;
      const pct = entries.length ? Math.round((mastered / entries.length) * 100) : 0;
      const meta = getCategoryMeta(cat.id);

      const sampleTitles = entries.slice(0, 3).map((e) => e.title);

      const card = el('button', {
        type: 'button',
        class: 'category-tile',
        onClick: () => {
          this.selectedCategoryId = cat.id;
          this.render(container);
        }
      }, [
        el('div', { class: 'category-tile-top' }, [
          el('div', { class: 'category-icon-box' }, [createCategoryIcon(cat.id, 22)]),
          el('span', { class: 'category-count-badge', text: `${entries.length}項目` })
        ]),
        el('h2', { class: 'category-tile-title', text: cat.label }),
        el('p', { class: 'category-tile-samples', text: sampleTitles.join(' / ') }),
        el('div', { class: 'category-tile-progress' }, [
          el('div', { class: 'progress-track' }, [
            (() => {
              const f = el('div', { class: 'progress-fill' });
              f.style.width = `${pct}%`;
              return f;
            })()
          ]),
          el('div', { class: 'category-tile-stats' }, [
            el('span', { text: `習得 ${mastered}/${entries.length}` }),
            learning > 0 ? el('span', { class: 'learning-count', text: `練習中 ${learning}` }) : null
          ])
        ])
      ]);
      card.style.setProperty('--cat-accent', meta.accent);
      card.style.setProperty('--cat-tint', meta.tint);
      grid.appendChild(card);
    }

    container.appendChild(grid);
  }

  _renderCategoryDetail(container, categoryId) {
    const cat = this.db.categoryMap.get(categoryId);
    const meta = getCategoryMeta(categoryId);
    const allEntries = this.db.entriesByCategory.get(categoryId) || [];

    const filtered = allEntries.filter((e) => {
      if (this.levelFilter && String(e.level) !== this.levelFilter) return false;
      if (this.statusFilter) {
        const it = this.store.getItem(e.id);
        if (this.statusFilter === 'favorite' && !it.favorite) return false;
        if (this.statusFilter !== 'favorite' && it.status !== this.statusFilter) return false;
      }
      return true;
    });

    const header = el('section', { class: 'cat-detail-header' }, [
      el('button', {
        type: 'button',
        class: 'btn-ghost btn-sm',
        text: '← 分野一覧へ戻る',
        onClick: () => {
          this.selectedCategoryId = null;
          this.render(container);
        }
      }),
      el('div', { class: 'cat-detail-title-row' }, [
        el('div', { class: 'category-icon-box category-icon-lg' }, [createCategoryIcon(categoryId, 26)]),
        el('div', {}, [
          el('h1', { class: 'page-title', text: cat?.label || categoryId }),
          el('p', { class: 'page-subtitle', text: `${allEntries.length}項目中 ${filtered.length}項目を表示` })
        ])
      ]),
      el('div', { class: 'chip-scroller' }, [
        ...['', '1', '2', '3'].map((lv) =>
          el('button', {
            type: 'button',
            class: `filter-chip ${this.levelFilter === lv ? 'is-active' : ''}`,
            text: lv === '' ? '全レベル' : LEVEL_LABELS[lv],
            onClick: () => {
              this.levelFilter = lv;
              this.render(container);
            }
          })
        ),
        ...[['', '全状態'], ['unseen', '未学習'], ['learning', '練習中'], ['mastered', '習得済み'], ['favorite', '★ お気に入り']].map(([st, lbl]) =>
          el('button', {
            type: 'button',
            class: `filter-chip ${this.statusFilter === st ? 'is-active' : ''}`,
            text: lbl,
            onClick: () => {
              this.statusFilter = st;
              this.render(container);
            }
          })
        )
      ])
    ]);
    header.style.setProperty('--cat-accent', meta.accent);
    header.style.setProperty('--cat-tint', meta.tint);
    container.appendChild(header);

    if (filtered.length === 0) {
      container.appendChild(
        el('div', { class: 'empty-state empty-state-sm' }, [
          el('p', { text: 'この条件に一致する項目はありません。フィルタを解除してみてください。' })
        ])
      );
      return;
    }

    container.appendChild(
      el('div', { class: 'entry-grid' },
        filtered.map((entry) =>
          createEntryCard({
            entry,
            db: this.db,
            store: this.store,
            onOpen: (id) => this.onOpenDetail(id)
          })
        )
      )
    );
  }
}
