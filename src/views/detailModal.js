// 項目詳細モーダル／ボトムシート（履歴スタック・関連項目・逆リンク・環境分岐・出典・個人メモ）
import { el, clearNode, createShortcutCombo, renderStepText, dedupeInputsForDisplay, parseShortcutString } from '../keycaps.js';
import { getCategoryMeta, LEVEL_LABELS, STATUS_LABELS, showToast } from './components.js';
import { tokenToKeyId } from '../keyboardData.js';
import { sound } from '../sound.js';

export class DetailModal {
  constructor({ db, store, onNavigateKeyboard, onNavigatePractice, onNavigateCategory, onCloseRefresh }) {
    this.db = db;
    this.store = store;
    this.onNavigateKeyboard = onNavigateKeyboard;
    this.onNavigatePractice = onNavigatePractice;
    this.onNavigateCategory = onNavigateCategory;
    this.onCloseRefresh = onCloseRefresh;
    this.historyStack = [];
    this.currentId = null;
    this.dirty = false;

    this.backdrop = el('div', {
      class: 'detail-backdrop',
      hidden: true,
      onClick: (ev) => {
        if (ev.target === this.backdrop) this.close();
      }
    });
    this.sheet = el('div', {
      class: 'detail-sheet',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': '操作の詳細'
    });
    this.backdrop.appendChild(this.sheet);
    document.body.appendChild(this.backdrop);
  }

  isOpen() {
    return !this.backdrop.hidden;
  }

  open(entryId, { pushHistory = true } = {}) {
    const entry = this.db.entryMap.get(entryId);
    if (!entry) return;
    if (pushHistory && this.currentId && this.currentId !== entryId) {
      this.historyStack.push(this.currentId);
    }
    this.currentId = entryId;
    this.store.recordVisit(entryId);
    this.backdrop.hidden = false;
    document.body.classList.add('modal-open');
    this.render();
    requestAnimationFrame(() => {
      this.backdrop.classList.add('is-open');
      this.sheet.scrollTop = 0;
    });
  }

  back() {
    if (this.historyStack.length > 0) {
      const prev = this.historyStack.pop();
      this.open(prev, { pushHistory: false });
    } else {
      this.close();
    }
  }

  close() {
    this.backdrop.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    this.historyStack = [];
    this.currentId = null;
    this.backdrop.hidden = true;
    if (this.dirty && typeof this.onCloseRefresh === 'function') {
      this.dirty = false;
      this.onCloseRefresh();
    }
  }

  render() {
    const entry = this.db.entryMap.get(this.currentId);
    if (!entry) return;
    clearNode(this.sheet);

    const cat = this.db.categoryMap.get(entry.category_id);
    const meta = getCategoryMeta(entry.category_id);
    const itemState = this.store.getItem(entry.id);
    this.sheet.style.setProperty('--cat-accent', meta.accent);
    this.sheet.style.setProperty('--cat-tint', meta.tint);

    // Sticky top header
    const header = el('div', { class: 'detail-header' }, [
      el('div', { class: 'detail-header-left' }, [
        this.historyStack.length > 0
          ? el('button', {
              type: 'button',
              class: 'btn-ghost btn-sm',
              onClick: () => this.back(),
              text: `← 戻る (${this.historyStack.length})`
            })
          : null,
        el('button', {
          type: 'button',
          class: 'cat-pill cat-pill-btn',
          onClick: () => {
            this.close();
            this.onNavigateCategory(entry.category_id);
          }
        }, [
          el('span', { class: 'cat-dot' }),
          el('span', { text: cat?.label || entry.category_id })
        ]),
        el('span', { class: `level-pill level-${entry.level}`, text: LEVEL_LABELS[entry.level] || '' })
      ]),
      el('div', { class: 'detail-header-right' }, [
        el('button', {
          type: 'button',
          class: `btn-icon-round ${itemState.favorite ? 'is-star-active' : ''}`,
          'aria-label': itemState.favorite ? 'お気に入り解除' : 'お気に入り登録',
          title: 'お気に入り',
          onClick: () => {
            const active = this.store.toggleFavorite(entry.id);
            this.dirty = true;
            if (active) sound.playSpark(); else sound.playKeyClick(0.9);
            showToast(active ? 'お気に入りに追加しました' : 'お気に入りを解除しました');
            this.render();
          },
          text: itemState.favorite ? '★' : '☆'
        }),
        el('button', {
          type: 'button',
          class: 'btn-icon-round',
          'aria-label': '閉じる',
          title: '閉じる (Esc)',
          onClick: () => this.close(),
          text: '✕'
        })
      ])
    ]);

    const body = el('div', { class: 'detail-body' });

    // Title & summary
    body.appendChild(el('h2', { class: 'detail-title', text: entry.title }));
    body.appendChild(el('p', { class: 'detail-desc', text: entry.description }));

    // Inputs showcase + quick jump to keyboard / practice
    const displayInputs = dedupeInputsForDisplay(entry.inputs);
    if (displayInputs.length > 0) {
      const firstStrokes = parseShortcutString(displayInputs[0]);
      const firstMainKey = firstStrokes[0] ? tokenToKeyId(firstStrokes[0][firstStrokes[0].length - 1]) : null;
      const firstMods = firstStrokes[0]
        ? firstStrokes[0].slice(0, -1).map(tokenToKeyId).filter((k) => ['Ctrl', 'Shift', 'Alt', 'Win'].includes(k))
        : [];

      body.appendChild(
        el('section', { class: 'detail-key-showcase' }, [
          el('div', { class: 'detail-key-list' },
            displayInputs.map((inp) => createShortcutCombo(inp, 'lg'))
          ),
          el('div', { class: 'detail-key-actions' }, [
            firstMainKey
              ? el('button', {
                  type: 'button',
                  class: 'btn-secondary btn-sm',
                  onClick: () => {
                    this.close();
                    this.onNavigateKeyboard({ modifiers: firstMods, selectedKey: firstMainKey });
                  },
                  text: 'キーボード図鑑で見る'
                })
              : null,
            el('button', {
              type: 'button',
              class: 'btn-primary btn-sm',
              onClick: () => {
                this.close();
                this.onNavigatePractice(entry.id);
              },
              text: 'この操作を練習する'
            })
          ])
        ])
      );
    }

    // Learning status segmented bar
    body.appendChild(
      el('section', { class: 'detail-status-bar' }, [
        el('span', { class: 'detail-status-label', text: '習得状況' }),
        el('div', { class: 'segmented-control', role: 'group', 'aria-label': '習得状況を選択' },
          ['unseen', 'learning', 'mastered'].map((st) =>
            el('button', {
              type: 'button',
              class: `seg-btn ${itemState.status === st ? 'is-active' : ''} seg-${st}`,
              onClick: () => {
                this.store.setStatus(entry.id, st);
                this.dirty = true;
                if (st === 'mastered') sound.playSuccess(); else sound.playKeyClick(1.0);
                showToast(`「${STATUS_LABELS[st]}」に更新しました`, st === 'mastered' ? 'success' : 'info');
                this.render();
              },
              text: STATUS_LABELS[st]
            })
          )
        )
      ])
    );

    // Steps
    body.appendChild(
      el('section', { class: 'detail-section' }, [
        el('h3', { class: 'detail-section-title', text: '操作手順' }),
        el('ol', { class: 'step-list' },
          (entry.steps || []).map((step, i) =>
            el('li', { class: 'step-item' }, [
              el('span', { class: 'step-num', text: String(i + 1) }),
              renderStepText(step)
            ])
          )
        )
      ])
    );

    // Examples
    if (entry.examples?.length) {
      body.appendChild(
        el('section', { class: 'detail-section detail-box-example' }, [
          el('h3', { class: 'detail-section-title', text: 'こんな場面で役立つ' }),
          el('ul', { class: 'bullet-list' },
            entry.examples.map((ex) => el('li', { text: ex }))
          )
        ])
      );
    }

    // Cautions
    if (entry.cautions?.length) {
      body.appendChild(
        el('section', { class: 'detail-section detail-box-caution' }, [
          el('h3', { class: 'detail-section-title', text: '条件・注意点' }),
          el('ul', { class: 'bullet-list' },
            entry.cautions.map((c) => el('li', { text: c }))
          )
        ])
      );
    }

    // Environment & variants
    const env = entry.environment;
    if (env) {
      const osLabels = (env.os_ids || []).map((id) => this.db.taxonomy.platforms[id] || id);
      const modeLabel = this.db.taxonomy.modes[env.mode] || env.mode;

      const envGrid = el('div', { class: 'env-grid' }, [
        el('div', { class: 'env-item' }, [
          el('span', { class: 'env-label', text: '対象OS' }),
          el('div', { class: 'chip-row' }, osLabels.map((l) => el('span', { class: 'meta-chip', text: l })))
        ]),
        el('div', { class: 'env-item' }, [
          el('span', { class: 'env-label', text: '対象アプリ' }),
          el('div', { class: 'chip-row' }, (env.products || []).map((p) => el('span', { class: 'meta-chip', text: p.label })))
        ]),
        el('div', { class: 'env-item' }, [
          el('span', { class: 'env-label', text: '実行形態' }),
          el('span', { class: 'meta-chip', text: modeLabel })
        ])
      ]);

      const envSection = el('section', { class: 'detail-section' }, [
        el('h3', { class: 'detail-section-title', text: '適用環境と分岐' }),
        envGrid
      ]);

      if (env.requirements?.length) {
        envSection.appendChild(
          el('div', { class: 'env-req' }, [
            el('span', { class: 'env-label', text: '必要条件: ' }),
            el('span', { text: env.requirements.join(' / ') })
          ])
        );
      }

      if (env.variants?.length) {
        envSection.appendChild(
          el('div', { class: 'variant-list' },
            env.variants.map((v) =>
              el('div', { class: 'variant-card' }, [
                el('div', { class: 'variant-when', text: v.when }),
                el('div', { class: 'variant-action', text: v.action })
              ])
            )
          )
        );
      }
      body.appendChild(envSection);
    }

    // Comparisons belonging to this entry
    const cmps = this.db.comparisonsByEntry.get(entry.id) || [];
    if (cmps.length) {
      for (const cmp of cmps) {
        body.appendChild(
          el('section', { class: 'detail-section detail-box-compare' }, [
            el('h3', { class: 'detail-section-title', text: `同じキーの使い分け：${cmp.question}` }),
            el('div', { class: 'compare-mini-grid' },
              cmp.cases.map((c) => {
                const isSelf = c.entry_id === entry.id;
                return el('button', {
                  type: 'button',
                  class: `compare-mini-card ${isSelf ? 'is-current' : ''}`,
                  onClick: () => { if (!isSelf) this.open(c.entry_id); }
                }, [
                  el('div', { class: 'compare-mini-when', text: c.when }),
                  el('div', { class: 'compare-mini-uses', text: c.uses })
                ]);
              })
            )
          ])
        );
      }
    }

    // Related entries & reverse links
    const directRelated = (entry.related_ids || []).map((id) => this.db.entryMap.get(id)).filter(Boolean);
    const reverseIds = (this.db.reverseRelatedMap.get(entry.id) || []).filter(
      (id) => !(entry.related_ids || []).includes(id)
    );
    const reverseRelated = reverseIds.map((id) => this.db.entryMap.get(id)).filter(Boolean);

    if (directRelated.length || reverseRelated.length) {
      const relSection = el('section', { class: 'detail-section' }, [
        el('h3', { class: 'detail-section-title', text: 'つながる関連知識' })
      ]);

      const makeRelCard = (rel, badgeText = '') =>
        el('button', {
          type: 'button',
          class: 'related-link-card',
          onClick: () => this.open(rel.id)
        }, [
          el('div', { class: 'related-link-top' }, [
            el('span', { class: 'related-link-title', text: rel.title }),
            badgeText ? el('span', { class: 'related-dir-badge', text: badgeText }) : null
          ]),
          rel.inputs?.length
            ? el('div', { class: 'related-link-keys' }, [createShortcutCombo(rel.inputs[0], 'sm')])
            : null,
          el('div', { class: 'related-link-desc', text: rel.description })
        ]);

      if (directRelated.length) {
        relSection.appendChild(
          el('div', { class: 'related-grid' }, directRelated.map((r) => makeRelCard(r)))
        );
      }
      if (reverseRelated.length) {
        relSection.appendChild(el('div', { class: 'related-subhead', text: 'この操作と合わせて参照されている項目' }));
        relSection.appendChild(
          el('div', { class: 'related-grid' }, reverseRelated.slice(0, 6).map((r) => makeRelCard(r, '被参照')))
        );
      }
      body.appendChild(relSection);
    }

    // Personal Note
    const noteInput = el('textarea', {
      class: 'detail-note-input',
      rows: '2',
      placeholder: '自分用のメモ・仕事での使いどころを記録（端末内保存＆同期対象）'
    });
    noteInput.value = itemState.note || '';
    const noteSaveBtn = el('button', {
      type: 'button',
      class: 'btn-secondary btn-sm',
      text: 'メモを保存',
      onClick: () => {
        this.store.setNote(entry.id, noteInput.value.trim());
        showToast('メモを保存しました', 'success');
      }
    });
    body.appendChild(
      el('section', { class: 'detail-section' }, [
        el('div', { class: 'detail-note-head' }, [
          el('h3', { class: 'detail-section-title', text: 'マイメモ' }),
          noteSaveBtn
        ]),
        noteInput
      ])
    );

    // Keywords & Goals
    if (entry.goals?.length || entry.keywords?.length) {
      body.appendChild(
        el('section', { class: 'detail-section detail-tags-section' }, [
          ...(entry.goals || []).map((g) => el('span', { class: 'goal-tag', text: `# ${g}` })),
          ...(entry.keywords || []).map((k) => el('span', { class: 'kw-tag', text: k }))
        ])
      );
    }

    // Sources
    const allSourceIds = [
      ...(entry.verification?.source_ids || []),
      ...(entry.environment?.variants || []).flatMap((v) => v.source_ids || [])
    ];
    const uniqueSources = [...new Set(allSourceIds)].map((id) => this.db.sourceMap.get(id)).filter(Boolean);
    if (uniqueSources.length) {
      body.appendChild(
        el('section', { class: 'detail-section detail-sources' }, [
          el('h3', { class: 'detail-section-title', text: `公式出典（確認日: ${entry.verification?.reviewed_on || ''}）` }),
          el('ul', { class: 'source-list' },
            uniqueSources.map((s) =>
              el('li', {}, [
                el('a', {
                  href: s.url,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  class: 'source-link'
                }, [
                  el('span', { class: 'source-pub', text: s.publisher }),
                  el('span', { text: s.title })
                ])
              ])
            )
          )
        ])
      );
    }

    this.sheet.appendChild(header);
    this.sheet.appendChild(body);
  }
}
