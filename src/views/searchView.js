// 逆引き検索ビュー（コマンドステージ＋「知ってた？今日のシークレット1枚」スポットライト）
import { el, clearNode, createShortcutCombo, dedupeInputsForDisplay } from '../keycaps.js';
import { searchEntries } from '../dataLoader.js';
import { createEntryCard } from './components.js';
import { keyboardEventToKeyId, keyIdToReadableLabel, MODIFIER_IDS } from '../keyboardData.js';
import { sound } from '../sound.js';

const SUGGESTED_QUERIES = [
  { label: 'タブ復元', q: 'タブ復元' },
  { label: '画面の文字をコピー', q: '画面の文字' },
  { label: 'クリップボード履歴', q: 'Win+V' },
  { label: 'ウィンドウを並べる', q: 'スナップ' },
  { label: '画面録画', q: '画面録画' },
  { label: 'Ctrl+Shift+T', q: 'Ctrl+Shift+T' },
  { label: '半角・カタカナ変換', q: 'カタカナ' },
  { label: 'Excel XLOOKUP', q: 'XLOOKUP' }
];

export class SearchView {
  constructor({ db, store, onOpenDetail, onSwitchTab }) {
    this.db = db;
    this.store = store;
    this.onOpenDetail = onOpenDetail;
    this.onSwitchTab = onSwitchTab;

    this.query = '';
    this.filters = {
      goal: '',
      category: '',
      level: '',
      os: '',
      mode: '',
      product: '',
      status: '',
      hasShortcutOnly: false
    };
    this.showAdvanced = false;
    this.capturingKey = false;
    this.focusedIndex = -1;
    this.currentResults = [];
    this.inputEl = null;
    this.resultsHost = null;
    this.countHost = null;
    this.spotlightHost = null;
    this.stageGridEl = null;
    this.root = null;

    // 魅力的なスポットライト候補（隠れ機能 + キー操作あり）
    const hiddenCol = db.discovery.collections.find((c) => c.id === 'hidden-features');
    const hiddenIds = new Set(hiddenCol?.entry_ids || []);
    const primary = db.entries.filter((e) => hiddenIds.has(e.id));
    const secondary = db.entries.filter((e) => !hiddenIds.has(e.id) && e.inputs?.length > 0 && e.level >= 2);
    this.spotlightPool = [...primary, ...secondary];
    this.spotlightIndex = Math.floor(Math.random() * Math.max(1, primary.length));
  }

  focusInput() {
    if (this.inputEl) {
      this.inputEl.focus();
      this.inputEl.select();
    }
  }

  setQuery(q) {
    this.query = q;
    if (this.inputEl) this.inputEl.value = q;
    this._renderResults();
  }

  applyCategoryFilter(categoryId) {
    this.filters.category = categoryId;
    if (this.root) this.render(this.root);
  }

  _hasActiveSearchOrFilter() {
    return Boolean(
      this.query.trim() ||
      this.filters.goal ||
      this.filters.category ||
      this.filters.level ||
      this.filters.os ||
      this.filters.mode ||
      this.filters.product ||
      this.filters.status ||
      this.filters.hasShortcutOnly
    );
  }

  render(container) {
    this.root = container;
    clearNode(container);

    const activeFilterCount = [
      this.filters.category,
      this.filters.level,
      this.filters.os,
      this.filters.mode,
      this.filters.product,
      this.filters.status,
      this.filters.hasShortcutOnly ? '1' : ''
    ].filter(Boolean).length;

    const isSearching = this._hasActiveSearchOrFilter();

    // Stage Grid: Command Search Panel + Dark Hardware Secret Spotlight
    const stageGrid = el('div', { class: `search-stage-grid ${isSearching ? 'is-searching' : ''}` });
    this.stageGridEl = stageGrid;

    const hero = el('section', { class: 'search-hero' }, [
      el('div', { class: 'search-hero-top' }, [
        el('div', {}, [
          el('div', { class: 'search-kicker', text: 'COMMAND LOOKUP // 逆引き検索' }),
          el('h1', { class: 'page-title', text: 'やりたいこと・キーから瞬時に引く' }),
          el('p', {
            class: 'page-subtitle',
            text: `${this.db.entries.length}項目のWindows・アプリ操作を横断検索。機能名を知らなくても目的語で見つかります。`
          })
        ])
      ])
    ]);

    const input = el('input', {
      type: 'search',
      class: 'search-input',
      id: 'main-search-input',
      placeholder: '例: タブ復元、画面の文字、Ctrl+Shift+T、ウィンドウ並べる…',
      autocomplete: 'off',
      spellcheck: 'false',
      'aria-label': '目的やキー名で検索'
    });
    input.value = this.query;
    this.inputEl = input;

    input.addEventListener('input', () => {
      this.query = input.value;
      this.focusedIndex = -1;
      const nowSearching = this._hasActiveSearchOrFilter();
      if (this.stageGridEl) this.stageGridEl.classList.toggle('is-searching', nowSearching);
      if (this.spotlightHost) this.spotlightHost.hidden = nowSearching;
      this._renderResults();
    });

    input.addEventListener('keydown', (ev) => {
      if (this.capturingKey) {
        ev.preventDefault();
        ev.stopPropagation();
        const kid = keyboardEventToKeyId(ev);
        if (!kid) return;
        sound.playKeyClick(1.1);
        const parts = [];
        if (ev.ctrlKey && kid !== 'Ctrl') parts.push('Ctrl');
        if (ev.shiftKey && kid !== 'Shift') parts.push('Shift');
        if (ev.altKey && kid !== 'Alt') parts.push('Alt');
        if (ev.metaKey && kid !== 'Win') parts.push('Win');
        if (!MODIFIER_IDS.includes(kid) || parts.length === 0) {
          parts.push(keyIdToReadableLabel(kid));
        }
        const combo = parts.join('+');
        this.query = combo;
        input.value = combo;
        this.capturingKey = false;
        captureBtn.classList.remove('is-capturing');
        captureBtn.textContent = '⌨ キーで入力';
        if (this.stageGridEl) this.stageGridEl.classList.add('is-searching');
        if (this.spotlightHost) this.spotlightHost.hidden = true;
        this._renderResults();
        return;
      }

      if (ev.key === 'ArrowDown' && this.currentResults.length > 0) {
        ev.preventDefault();
        this.focusedIndex = Math.min(this.currentResults.length - 1, this.focusedIndex + 1);
        this._highlightFocused();
      } else if (ev.key === 'ArrowUp' && this.currentResults.length > 0) {
        ev.preventDefault();
        this.focusedIndex = Math.max(0, this.focusedIndex - 1);
        this._highlightFocused();
      } else if (ev.key === 'Enter' && this.currentResults.length > 0) {
        const target = this.currentResults[this.focusedIndex >= 0 ? this.focusedIndex : 0];
        if (target) {
          ev.preventDefault();
          this.onOpenDetail(target.entry.id);
        }
      }
    });

    const captureBtn = el('button', {
      type: 'button',
      class: `btn-key-capture ${this.capturingKey ? 'is-capturing' : ''}`,
      title: '押した実キーの組み合わせを検索欄へ入力',
      text: this.capturingKey ? 'キーを押してください…' : '⌨ キーで入力',
      onClick: () => {
        sound.playKeyClick(1.0);
        this.capturingKey = !this.capturingKey;
        captureBtn.classList.toggle('is-capturing', this.capturingKey);
        captureBtn.textContent = this.capturingKey ? 'キーを押してください…' : '⌨ キーで入力';
        if (this.capturingKey) input.focus();
      }
    });

    const clearBtn = el('button', {
      type: 'button',
      class: 'btn-clear-search',
      'aria-label': '検索語をクリア',
      text: 'クリア',
      onClick: () => {
        this.query = '';
        input.value = '';
        this.focusedIndex = -1;
        this.render(container);
        this.focusInput();
      }
    });

    hero.appendChild(
      el('div', { class: 'search-box-wrap' }, [
        el('span', { class: 'search-icon', 'aria-hidden': 'true', text: '⌕' }),
        input,
        el('div', { class: 'search-box-actions' }, [
          captureBtn,
          clearBtn,
          el('kbd', { class: 'shortcut-hint-badge', title: '/ または Ctrl+K で即検索', text: '/' })
        ])
      ])
    );

    // Goal quick chips
    hero.appendChild(
      el('div', { class: 'chip-scroller', role: 'group', 'aria-label': '目的から絞り込む' }, [
        el('button', {
          type: 'button',
          class: `filter-chip ${!this.filters.goal ? 'is-active' : ''}`,
          text: 'すべて',
          onClick: () => {
            sound.playKeyClick(1.0);
            this.filters.goal = '';
            this.render(container);
          }
        }),
        ...this.db.goals.map((g) =>
          el('button', {
            type: 'button',
            class: `filter-chip ${this.filters.goal === g.label ? 'is-active' : ''}`,
            onClick: () => {
              sound.playKeyClick(1.04);
              this.filters.goal = this.filters.goal === g.label ? '' : g.label;
              this.render(container);
            }
          }, [
            el('span', { text: g.label }),
            el('span', { class: 'chip-count', text: String(g.count) })
          ])
        )
      ])
    );

    // Filter toolbar
    hero.appendChild(
      el('div', { class: 'search-toolbar' }, [
        el('div', { class: 'search-toolbar-left' }, [
          el('button', {
            type: 'button',
            class: `btn-ghost btn-sm ${this.showAdvanced || activeFilterCount > 0 ? 'is-active-tint' : ''}`,
            onClick: () => {
              sound.playKeyClick(0.95);
              this.showAdvanced = !this.showAdvanced;
              this.render(container);
            },
            text: `詳細絞り込み${activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}`
          }),
          el('button', {
            type: 'button',
            class: `btn-ghost btn-sm ${this.filters.hasShortcutOnly ? 'is-active-tint' : ''}`,
            onClick: () => {
              sound.playKeyClick(1.02);
              this.filters.hasShortcutOnly = !this.filters.hasShortcutOnly;
              this.render(container);
            },
            text: 'キー操作ありのみ'
          }),
          isSearching
            ? el('button', {
                type: 'button',
                class: 'btn-ghost btn-sm',
                onClick: () => {
                  this.query = '';
                  this.filters = {
                    goal: '', category: '', level: '', os: '', mode: '', product: '', status: '', hasShortcutOnly: false
                  };
                  this.render(container);
                },
                text: '条件リセット'
              })
            : null
        ]),
        el('div', { class: 'search-toolbar-right' }, [
          (this.countHost = el('span', { class: 'result-count-label' })),
          el('button', {
            type: 'button',
            class: 'btn-ghost btn-sm',
            onClick: () => {
              this.store.setPref('compactList', !this.store.state.prefs.compactList);
              this._renderResults();
            },
            text: this.store.state.prefs.compactList ? 'カード表示' : 'コンパクト'
          })
        ])
      ])
    );

    if (this.showAdvanced) {
      const makeSelect = (label, key, options) => {
        const sel = el('select', { class: 'filter-select', 'aria-label': label }, [
          el('option', { value: '', text: 'すべて' }),
          ...options.map((opt) => el('option', { value: opt.value, text: opt.label }))
        ]);
        sel.value = this.filters[key];
        sel.addEventListener('change', () => {
          this.filters[key] = sel.value;
          this._renderResults();
        });
        return el('label', { class: 'filter-field' }, [
          el('span', { class: 'filter-field-label', text: label }),
          sel
        ]);
      };

      hero.appendChild(
        el('div', { class: 'advanced-filters' }, [
          makeSelect('分野', 'category', this.db.taxonomy.categories.map((c) => ({ value: c.id, label: c.label }))),
          makeSelect('アプリ・機能', 'product', this.db.products.map((p) => ({ value: p.id, label: `${p.label} (${p.count})` }))),
          makeSelect('難易度', 'level', Object.entries(this.db.taxonomy.levels).map(([v, l]) => ({ value: v, label: l }))),
          makeSelect('OS', 'os', Object.entries(this.db.taxonomy.platforms).map(([v, l]) => ({ value: v, label: l }))),
          makeSelect('実行形態', 'mode', Object.entries(this.db.taxonomy.modes).map(([v, l]) => ({ value: v, label: l }))),
          makeSelect('習得・お気に入り', 'status', [
            { value: 'favorite', label: '★ お気に入り' },
            { value: 'unseen', label: '未学習' },
            { value: 'learning', label: '練習中' },
            { value: 'mastered', label: '習得済み' }
          ])
        ])
      );
    }

    stageGrid.appendChild(hero);

    // Dark Hardware Secret Spotlight Card
    this.spotlightHost = this._buildSpotlightCard();
    this.spotlightHost.hidden = isSearching;
    stageGrid.appendChild(this.spotlightHost);

    container.appendChild(stageGrid);

    // Quick discovery chips
    if (!isSearching) {
      container.appendChild(
        el('section', { class: 'quick-suggest-section' }, [
          el('div', { class: 'quick-suggest-label', text: 'TRY:' }),
          el('div', { class: 'quick-suggest-chips' },
            SUGGESTED_QUERIES.map((sq) =>
              el('button', {
                type: 'button',
                class: 'suggest-chip',
                text: sq.label,
                onClick: () => {
                  sound.playKeyClick(1.08);
                  this.query = sq.q;
                  input.value = sq.q;
                  if (this.stageGridEl) this.stageGridEl.classList.add('is-searching');
                  if (this.spotlightHost) this.spotlightHost.hidden = true;
                  this._renderResults();
                }
              })
            )
          )
        ])
      );
    }

    this.resultsHost = el('section', { class: 'results-section', 'aria-live': 'polite' });
    container.appendChild(this.resultsHost);

    this._renderResults();
  }

  _buildSpotlightCard() {
    const entry = this.spotlightPool[this.spotlightIndex % Math.max(1, this.spotlightPool.length)] || this.db.entries[0];
    const displayInputs = dedupeInputsForDisplay(entry?.inputs);
    const cat = this.db.categoryMap.get(entry.category_id);

    return el('aside', { class: 'spotlight-card', 'aria-label': '今日の発見ピックアップ' }, [
      el('div', { class: 'spotlight-top' }, [
        el('span', { class: 'spotlight-badge', text: `✦ SECRET PICK // ${cat?.label || ''}` }),
        el('button', {
          type: 'button',
          class: 'spotlight-shuffle-btn',
          text: '↻ 別の1枚',
          onClick: () => {
            sound.playKeyClick(1.18);
            this.spotlightIndex = (this.spotlightIndex + 1) % this.spotlightPool.length;
            const nextCard = this._buildSpotlightCard();
            this.spotlightHost.replaceWith(nextCard);
            this.spotlightHost = nextCard;
          }
        })
      ]),
      el('h2', { class: 'spotlight-title', text: entry.title }),
      displayInputs.length > 0
        ? el('div', { class: 'spotlight-keys' },
            displayInputs.slice(0, 2).map((inp) => createShortcutCombo(inp, 'lg'))
          )
        : null,
      el('p', { class: 'spotlight-desc', text: entry.examples?.[0] || entry.description }),
      el('div', { class: 'spotlight-foot' }, [
        el('button', {
          type: 'button',
          class: 'spotlight-open-btn',
          text: '手順を見る →',
          onClick: () => this.onOpenDetail(entry.id)
        }),
        el('button', {
          type: 'button',
          class: 'spotlight-more-btn',
          text: '発見デッキでめくる ✦',
          onClick: () => this.onSwitchTab('discover')
        })
      ])
    ]);
  }

  _highlightFocused() {
    const cards = this.resultsHost?.querySelectorAll('.entry-card') || [];
    cards.forEach((c, i) => {
      c.classList.toggle('is-focused', i === this.focusedIndex);
      if (i === this.focusedIndex) {
        c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
  }

  _renderResults() {
    if (!this.resultsHost) return;
    clearNode(this.resultsHost);

    const results = searchEntries(this.db, this.query, this.filters, this.store.state);
    this.currentResults = results;
    if (this.countHost) {
      this.countHost.textContent = `${results.length} HIT`;
    }

    if (results.length === 0) {
      this.resultsHost.appendChild(
        el('div', { class: 'empty-state' }, [
          el('div', { class: 'empty-icon', text: '⌕' }),
          el('h3', { text: '一致する操作が見つかりませんでした' }),
          el('p', { text: '別の言い回し（例: 「画面」「タブ」「保存」）や、絞り込み条件を緩めてお試しください。' }),
          el('button', {
            type: 'button',
            class: 'btn-primary',
            text: '発見デッキで新しい機能に出会う',
            onClick: () => this.onSwitchTab('discover')
          })
        ])
      );
      return;
    }

    const compact = Boolean(this.store.state.prefs.compactList);
    const grid = el('div', { class: compact ? 'entry-list-compact' : 'entry-grid' });

    const limit = 60;
    const renderSlice = (start, end) => {
      for (let i = start; i < Math.min(end, results.length); i++) {
        const r = results[i];
        grid.appendChild(
          createEntryCard({
            entry: r.entry,
            db: this.db,
            store: this.store,
            onOpen: (id) => this.onOpenDetail(id),
            matchReason: r.matchReason,
            compact,
            highlight: i === this.focusedIndex
          })
        );
      }
    };

    renderSlice(0, limit);
    this.resultsHost.appendChild(grid);

    if (results.length > limit) {
      let shown = limit;
      const moreBtn = el('button', {
        type: 'button',
        class: 'btn-secondary load-more-btn',
        text: `さらに表示（残り ${results.length - shown} 件）`,
        onClick: () => {
          sound.playKeyClick(1.0);
          const next = shown + 60;
          renderSlice(shown, next);
          shown = next;
          if (shown >= results.length) {
            moreBtn.remove();
          } else {
            moreBtn.textContent = `さらに表示（残り ${results.length - shown} 件）`;
          }
        }
      });
      this.resultsHost.appendChild(moreBtn);
    }
  }
}
