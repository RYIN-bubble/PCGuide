// 発見（探索モード）ビュー：物理カードスタック・探索者ランク・目的別7コレクション・文脈別キー比較4種
import { el, clearNode, createShortcutCombo, dedupeInputsForDisplay } from '../keycaps.js';
import { getCategoryMeta, LEVEL_LABELS, showToast } from './components.js';
import { sound } from '../sound.js';

function getExplorerRank(score) {
  if (score >= 120) return 'LV.5 鍵盤書庫の賢者';
  if (score >= 60) return 'LV.4 操作盤マスター';
  if (score >= 25) return 'LV.3 時短クラフトマン';
  if (score >= 8) return 'LV.2 鍵盤の案内人';
  return 'LV.1 探索ルーキー';
}

export class DiscoverView {
  constructor({ db, store, onOpenDetail }) {
    this.db = db;
    this.store = store;
    this.onOpenDetail = onOpenDetail;

    this.deckPool = [];
    this.deckIndex = 0;
    this.deckMode = 'hidden'; // 'hidden' | 'unseen' | 'all'
    this.activeCollectionId = null;
    this.root = null;
  }

  _buildDeck() {
    const hiddenCol = this.db.discovery.collections.find((c) => c.id === 'hidden-features');
    const hiddenSet = new Set(hiddenCol?.entry_ids || []);

    let pool = [];
    if (this.deckMode === 'hidden') {
      const hiddenEntries = (hiddenCol?.entry_ids || []).map((id) => this.db.entryMap.get(id)).filter(Boolean);
      const bonus = this.db.entries.filter(
        (e) => !hiddenSet.has(e.id) && this.store.getItem(e.id).status === 'unseen' && (e.level >= 2 || e.inputs.length > 0)
      );
      pool = [...shuffle(hiddenEntries), ...shuffle(bonus)];
    } else if (this.deckMode === 'unseen') {
      pool = shuffle(this.db.entries.filter((e) => this.store.getItem(e.id).status === 'unseen'));
      if (pool.length === 0) pool = shuffle([...this.db.entries]);
    } else {
      pool = shuffle([...this.db.entries]);
    }

    this.deckPool = pool;
    this.deckIndex = 0;
  }

  render(container) {
    this.root = container;
    clearNode(container);
    if (this.deckPool.length === 0) this._buildDeck();

    const summary = this.store.getSummary(this.db.entries);
    const rankLabel = getExplorerRank(summary.mastered + summary.discovered);

    container.appendChild(
      el('section', { class: 'view-header' }, [
        el('div', {}, [
          el('div', { class: 'search-kicker', text: 'FIELD DISCOVERY // 未知の操作を発掘' }),
          el('h1', { class: 'page-title', text: '知らない機能を発見する' }),
          el('p', {
            class: 'page-subtitle',
            text: 'カードをめくって「こんな機能があったのか！」に出会う探索デッキと、目的別ストーリー。'
          })
        ]),
        el('div', { class: 'discover-rank-pill' }, [
          el('span', { class: 'discover-spark', text: '✦' }),
          el('span', { text: `${rankLabel} ・ 初耳 ${summary.discovered} 件` })
        ])
      ])
    );

    container.appendChild(this._renderDeckSection());
    container.appendChild(this._renderCollectionsSection());
    container.appendChild(this._renderComparisonsSection());
  }

  _renderDeckSection() {
    const entry = this.deckPool[this.deckIndex % Math.max(1, this.deckPool.length)];
    const section = el('section', { class: 'discover-deck-section' });

    section.appendChild(
      el('div', { class: 'deck-mode-bar' }, [
        el('div', { class: 'segmented-control' }, [
          { id: 'hidden', label: '隠れ機能' },
          { id: 'unseen', label: '未学習発掘' },
          { id: 'all', label: '全241件' }
        ].map((m) =>
          el('button', {
            type: 'button',
            class: `seg-btn ${this.deckMode === m.id ? 'is-active' : ''}`,
            text: m.label,
            onClick: () => {
              sound.playKeyClick(1.05);
              this.deckMode = m.id;
              this._buildDeck();
              this.render(this.root);
            }
          })
        )),
        el('button', {
          type: 'button',
          class: 'btn-secondary btn-sm',
          text: '↻ デッキを切る',
          onClick: () => {
            sound.playKeyClick(1.15);
            this._buildDeck();
            this.render(this.root);
          }
        })
      ])
    );

    if (!entry) return section;

    const cat = this.db.categoryMap.get(entry.category_id);
    const meta = getCategoryMeta(entry.category_id);
    const itemState = this.store.getItem(entry.id);

    const stackWrap = el('div', { class: 'deck-stack-wrap' });
    const card = el('div', { class: 'serendipity-card' });
    card.style.setProperty('--cat-accent', meta.accent);
    card.style.setProperty('--cat-tint', meta.tint);

    let startX = 0;
    card.addEventListener('touchstart', (ev) => {
      startX = ev.touches[0].clientX;
    }, { passive: true });
    card.addEventListener('touchend', (ev) => {
      const dx = ev.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 65) {
        if (dx > 0) {
          sound.playSpark();
          this.store.markDiscovered(entry.id, true);
          showToast('「初耳！」として練習リストに追加しました', 'success');
        } else {
          sound.playKeyClick(0.95);
        }
        this.deckIndex = (this.deckIndex + 1) % this.deckPool.length;
        this.render(this.root);
      }
    }, { passive: true });

    card.appendChild(
      el('div', { class: 'serendipity-top' }, [
        el('span', { class: 'cat-pill' }, [
          el('span', { class: 'cat-dot' }),
          el('span', { text: cat?.label || entry.category_id })
        ]),
        el('div', { class: 'serendipity-meta' }, [
          el('span', { class: `level-pill level-${entry.level}`, text: LEVEL_LABELS[entry.level] || '' }),
          el('span', { class: 'deck-pos', text: `NO.${String(this.deckIndex + 1).padStart(3, '0')} / ${this.deckPool.length}` })
        ])
      ])
    );

    card.appendChild(el('h2', { class: 'serendipity-title', text: entry.title }));

    const displayInputs = dedupeInputsForDisplay(entry.inputs);
    if (displayInputs.length) {
      card.appendChild(
        el('div', { class: 'serendipity-keys' },
          displayInputs.map((inp) => createShortcutCombo(inp, 'lg'))
        )
      );
    }

    card.appendChild(el('p', { class: 'serendipity-desc', text: entry.description }));

    if (entry.examples?.length) {
      card.appendChild(
        el('div', { class: 'serendipity-example' }, [
          el('span', { class: 'serendipity-example-lbl', text: 'USE CASE // 活用シーン' }),
          el('p', { text: entry.examples[0] })
        ])
      );
    }

    const advance = () => {
      this.deckIndex = (this.deckIndex + 1) % this.deckPool.length;
      this.render(this.root);
    };

    card.appendChild(
      el('div', { class: 'serendipity-actions' }, [
        el('button', {
          type: 'button',
          class: 'btn-deck btn-deck-known',
          onClick: () => {
            sound.playSuccess();
            this.store.setStatus(entry.id, 'mastered');
            showToast('習得済みにしました！', 'success');
            advance();
          }
        }, [
          el('span', { class: 'btn-deck-main', text: '✓ 知っていた' }),
          el('span', { class: 'btn-deck-sub', text: '習得済みにする' })
        ]),
        el('button', {
          type: 'button',
          class: 'btn-deck btn-deck-wow',
          onClick: () => {
            sound.playSpark();
            this.store.markDiscovered(entry.id, true);
            showToast('✦ 新発見！練習リストへ追加しました', 'success');
            advance();
          }
        }, [
          el('span', { class: 'btn-deck-main', text: '✦ 初耳！覚えたい' }),
          el('span', { class: 'btn-deck-sub', text: '練習中に追加' })
        ]),
        el('button', {
          type: 'button',
          class: `btn-deck btn-deck-star ${itemState.favorite ? 'is-active' : ''}`,
          onClick: () => {
            sound.playSpark();
            const on = this.store.toggleFavorite(entry.id);
            showToast(on ? '★ お気に入りに保存しました' : 'お気に入りを解除しました');
            this.render(this.root);
          }
        }, [
          el('span', { class: 'btn-deck-main', text: itemState.favorite ? '★ 保存済み' : '☆ 気になる' }),
          el('span', { class: 'btn-deck-sub', text: 'お気に入り' })
        ]),
        el('button', {
          type: 'button',
          class: 'btn-deck btn-deck-detail',
          onClick: () => this.onOpenDetail(entry.id)
        }, [
          el('span', { class: 'btn-deck-main', text: '手順を読む →' }),
          el('span', { class: 'btn-deck-sub', text: `関連 ${entry.related_ids.length} 件` })
        ])
      ])
    );

    card.appendChild(
      el('div', { class: 'serendipity-nav-row' }, [
        el('button', {
          type: 'button',
          class: 'btn-ghost btn-sm',
          text: '← 前のカード',
          onClick: () => {
            sound.playKeyClick(0.92);
            this.deckIndex = (this.deckIndex - 1 + this.deckPool.length) % this.deckPool.length;
            this.render(this.root);
          }
        }),
        el('span', { class: 'swipe-hint', text: 'iPhoneは右スワイプで「初耳！」、左スワイプで次へ' }),
        el('button', {
          type: 'button',
          class: 'btn-ghost btn-sm',
          text: 'スキップ →',
          onClick: () => {
            sound.playKeyClick(1.02);
            advance();
          }
        })
      ])
    );

    stackWrap.appendChild(card);
    section.appendChild(stackWrap);
    return section;
  }

  _renderCollectionsSection() {
    const section = el('section', { class: 'discover-section' }, [
      el('div', { class: 'section-head' }, [
        el('h2', { class: 'section-title', text: '目的別ストーリー・コレクション' }),
        el('p', { class: 'section-sub', text: 'テーマに沿って順番にたどる7つの厳選ルート' })
      ])
    ]);

    const grid = el('div', { class: 'collection-grid' });

    for (const col of this.db.discovery.collections || []) {
      const entries = col.entry_ids.map((id) => this.db.entryMap.get(id)).filter(Boolean);
      const done = entries.filter((e) => this.store.getItem(e.id).status === 'mastered').length;
      const pct = entries.length ? Math.round((done / entries.length) * 100) : 0;
      const isExpanded = this.activeCollectionId === col.id;

      const card = el('article', { class: `collection-card ${isExpanded ? 'is-expanded' : ''}` });
      card.appendChild(
        el('button', {
          type: 'button',
          class: 'collection-head-btn',
          onClick: () => {
            sound.playKeyClick(1.02);
            this.activeCollectionId = isExpanded ? null : col.id;
            this.render(this.root);
          }
        }, [
          el('div', { class: 'collection-title-row' }, [
            el('h3', { class: 'collection-title', text: col.title }),
            el('span', { class: 'collection-count', text: `${done}/${entries.length}` })
          ]),
          el('p', { class: 'collection-goal', text: col.goal }),
          el('div', { class: 'progress-track' }, [
            (() => {
              const fill = el('div', { class: 'progress-fill' });
              fill.style.width = `${pct}%`;
              return fill;
            })()
          ])
        ])
      );

      if (isExpanded) {
        card.appendChild(
          el('ol', { class: 'collection-steps' },
            entries.map((e, idx) => {
              const st = this.store.getItem(e.id).status;
              const displayInputs = dedupeInputsForDisplay(e.inputs);
              return el('li', { class: 'collection-step-item' }, [
                el('button', {
                  type: 'button',
                  class: `collection-step-btn status-border-${st}`,
                  onClick: () => this.onOpenDetail(e.id)
                }, [
                  el('span', { class: 'collection-step-num', text: st === 'mastered' ? '✓' : String(idx + 1) }),
                  el('div', { class: 'collection-step-body' }, [
                    el('div', { class: 'collection-step-title', text: e.title }),
                    el('div', { class: 'collection-step-desc', text: e.description })
                  ]),
                  displayInputs.length ? createShortcutCombo(displayInputs[0], 'sm') : null
                ])
              ]);
            })
          )
        );
      }

      grid.appendChild(card);
    }

    section.appendChild(grid);
    return section;
  }

  _renderComparisonsSection() {
    const section = el('section', { class: 'discover-section' }, [
      el('div', { class: 'section-head' }, [
        el('h2', { class: 'section-title', text: '同じキーなのに動きが違う！文脈比較図鑑' }),
        el('p', { class: 'section-sub', text: '前面のアプリによって役割が変わる代表的なキーを見比べる' })
      ])
    ]);

    const grid = el('div', { class: 'comparison-grid' });
    for (const cmp of this.db.discovery.comparisons || []) {
      grid.appendChild(
        el('article', { class: 'comparison-card' }, [
          el('div', { class: 'comparison-top' }, [
            createShortcutCombo(cmp.input.split('・')[0], 'md'),
            el('h3', { class: 'comparison-q', text: cmp.question })
          ]),
          el('div', { class: 'comparison-cases' },
            cmp.cases.map((c) =>
              el('button', {
                type: 'button',
                class: 'comparison-case-btn',
                onClick: () => this.onOpenDetail(c.entry_id)
              }, [
                el('span', { class: 'comparison-when', text: c.when }),
                el('span', { class: 'comparison-uses', text: c.uses })
              ])
            )
          )
        ])
      );
    }

    section.appendChild(grid);
    return section;
  }
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
