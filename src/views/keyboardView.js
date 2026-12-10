// 操作可能な視覚的キーボード図鑑（アルミ削り出しシャーシ・4連LED・JIS/US切替・打鍵音連動）
import { el, clearNode, createShortcutCombo } from '../keycaps.js';
import {
  getKeyboardLayout,
  queryKeyboardByModifiers,
  keyboardEventToKeyId,
  keyIdToReadableLabel,
  MODIFIER_IDS
} from '../keyboardData.js';
import { createEntryCard } from './components.js';
import { sound } from '../sound.js';

export class KeyboardView {
  constructor({ db, store, onOpenDetail }) {
    this.db = db;
    this.store = store;
    this.onOpenDetail = onOpenDetail;

    this.activeModifiers = new Set();
    this.selectedKey = 'Win';
    this.pressedKeys = new Set();
    this.root = null;
    this._boundKeyDown = null;
    this._boundKeyUp = null;
  }

  focusKey({ modifiers = [], selectedKey = null } = {}) {
    this.activeModifiers = new Set(modifiers.filter((m) => MODIFIER_IDS.includes(m)));
    if (selectedKey) this.selectedKey = selectedKey;
    if (this.root) this.render(this.root);
  }

  attachPhysicalKeyboard() {
    this.detachPhysicalKeyboard();
    this._boundKeyDown = (ev) => {
      if (ev.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) return;
      if (document.body.classList.contains('modal-open')) return;
      if (ev.target?.closest('button, a') && ['Enter', ' ', 'Tab'].includes(ev.key)) return;
      const kid = keyboardEventToKeyId(ev);
      if (!kid) return;

      if (!this.pressedKeys.has(kid)) {
        sound.playKeyClick(0.95 + Math.random() * 0.14);
      }
      this.pressedKeys.add(kid);
      this._updatePressedVisuals();

      if (!MODIFIER_IDS.includes(kid)) {
        const mods = [];
        if (ev.ctrlKey) mods.push('Ctrl');
        if (ev.shiftKey) mods.push('Shift');
        if (ev.altKey) mods.push('Alt');
        if (ev.metaKey) mods.push('Win');
        if (mods.length > 0 && !(ev.ctrlKey && ['r', 'l', 'w', 't', 'n'].includes(ev.key.toLowerCase()))) {
          ev.preventDefault();
          this.activeModifiers = new Set(mods);
        }
        this.selectedKey = kid;
        if (this.root) this.render(this.root);
      }
    };
    this._boundKeyUp = (ev) => {
      const kid = keyboardEventToKeyId(ev);
      if (kid) {
        this.pressedKeys.delete(kid);
        this._updatePressedVisuals();
      }
    };
    window.addEventListener('keydown', this._boundKeyDown);
    window.addEventListener('keyup', this._boundKeyUp);
  }

  detachPhysicalKeyboard() {
    if (this._boundKeyDown) window.removeEventListener('keydown', this._boundKeyDown);
    if (this._boundKeyUp) window.removeEventListener('keyup', this._boundKeyUp);
    this._boundKeyDown = null;
    this._boundKeyUp = null;
    this.pressedKeys.clear();
  }

  _updatePressedVisuals() {
    if (!this.root) return;
    const buttons = this.root.querySelectorAll('[data-key-id]');
    buttons.forEach((btn) => {
      const id = btn.dataset.keyId;
      btn.classList.toggle('is-physical-pressed', this.pressedKeys.has(id));
    });
  }

  render(container) {
    this.root = container;
    clearNode(container);

    const layoutMode = this.store.state.prefs.keyboardLayout || 'jis';
    const layout = getKeyboardLayout(layoutMode);
    const hitMap = queryKeyboardByModifiers(this.db.keyboardIndex, this.activeModifiers);

    container.appendChild(
      el('section', { class: 'view-header' }, [
        el('div', {}, [
          el('div', { class: 'search-kicker', text: 'TACTILE ATLAS // 触って探す鍵盤図鑑' }),
          el('h1', { class: 'page-title', text: '視覚的キーボード図鑑' }),
          el('p', {
            class: 'page-subtitle',
            text: '修飾キーをONにすると組み合わせが存在するキーが一斉に発光。PCの実キーボードを叩いても連動します。'
          })
        ]),
        el('div', { class: 'segmented-control', role: 'group', 'aria-label': 'キーボード配列切替' }, [
          el('button', {
            type: 'button',
            class: `seg-btn ${layoutMode === 'jis' ? 'is-active' : ''}`,
            text: 'JIS (日本語)',
            onClick: () => {
              sound.playKeyClick(1.05);
              this.store.setPref('keyboardLayout', 'jis');
              this.render(container);
            }
          }),
          el('button', {
            type: 'button',
            class: `seg-btn ${layoutMode === 'us' ? 'is-active' : ''}`,
            text: 'US (英語)',
            onClick: () => {
              sound.playKeyClick(1.05);
              this.store.setPref('keyboardLayout', 'us');
              this.render(container);
            }
          })
        ])
      ])
    );

    // Modifier Dock
    container.appendChild(
      el('section', { class: 'kb-mod-dock' }, [
        el('div', { class: 'kb-mod-dock-left' }, [
          el('span', { class: 'kb-mod-label', text: 'MODIFIERS:' }),
          ...MODIFIER_IDS.map((mod) => {
            const isOn = this.activeModifiers.has(mod);
            return el('button', {
              type: 'button',
              class: `kb-mod-toggle mod-${mod.toLowerCase()} ${isOn ? 'is-active' : ''}`,
              'aria-pressed': String(isOn),
              onClick: () => {
                sound.playKeyClick(isOn ? 0.9 : 1.15);
                if (this.activeModifiers.has(mod)) this.activeModifiers.delete(mod);
                else this.activeModifiers.add(mod);
                const nextMap = queryKeyboardByModifiers(this.db.keyboardIndex, this.activeModifiers);
                if (this.activeModifiers.size > 0 && (!this.selectedKey || !nextMap.has(this.selectedKey))) {
                  const firstHit = [...nextMap.keys()][0];
                  if (firstHit) this.selectedKey = firstHit;
                }
                this.render(container);
              }
            }, [
              el('span', { class: 'kb-mod-dot' }),
              el('span', { text: mod })
            ]);
          }),
          this.activeModifiers.size > 0
            ? el('button', {
                type: 'button',
                class: 'btn-ghost btn-sm',
                text: '解除',
                onClick: () => {
                  sound.playKeyClick(0.88);
                  this.activeModifiers.clear();
                  this.render(container);
                }
              })
            : null
        ]),
        el('div', { class: 'kb-mod-dock-right' }, [
          el('span', {
            class: 'kb-legend-status',
            text: this.activeModifiers.size > 0
              ? `${[...this.activeModifiers].join(' + ')} → ${hitMap.size} KEYS LIT`
              : 'ALL KEYS // 実打鍵・クリック両対応'
          })
        ])
      ])
    );

    // Preset Combos
    const presets = [
      { label: 'Win + …', mods: ['Win'] },
      { label: 'Ctrl + …', mods: ['Ctrl'] },
      { label: 'Ctrl + Shift + …', mods: ['Ctrl', 'Shift'] },
      { label: 'Win + Shift + …', mods: ['Win', 'Shift'] },
      { label: 'Win + Ctrl + …', mods: ['Win', 'Ctrl'] },
      { label: 'Alt + …', mods: ['Alt'] },
      { label: '全キー図鑑', mods: [] }
    ];
    container.appendChild(
      el('div', { class: 'chip-scroller kb-presets' },
        presets.map((p) => {
          const same = p.mods.length === this.activeModifiers.size && p.mods.every((m) => this.activeModifiers.has(m));
          return el('button', {
            type: 'button',
            class: `filter-chip ${same ? 'is-active' : ''}`,
            text: p.label,
            onClick: () => {
              sound.playKeyClick(1.08);
              this.activeModifiers = new Set(p.mods);
              const nextMap = queryKeyboardByModifiers(this.db.keyboardIndex, this.activeModifiers);
              if (p.mods.length > 0 && (!this.selectedKey || !nextMap.has(this.selectedKey))) {
                const first = [...nextMap.keys()][0];
                if (first) this.selectedKey = first;
              }
              this.render(container);
            }
          });
        })
      )
    );

    // Hardware Chassis + 4-LED Indicator Bank + Mechanical Key Deck
    const deckScroll = el('div', { class: 'kb-deck-scroll' });
    const chassis = el('div', { class: 'kb-chassis' });

    chassis.appendChild(
      el('div', { class: 'kb-chassis-bar' }, [
        el('div', { class: 'kb-chassis-brand' }, [
          el('span', { class: 'kb-screw', 'aria-hidden': 'true' }),
          el('span', { text: `KEYCRAFT // ${layoutMode === 'jis' ? 'JIS-109' : 'ANSI-104'} ATLAS` })
        ]),
        el('div', { class: 'kb-led-bank', 'aria-label': '修飾キーLEDインジケータ' }, [
          ...MODIFIER_IDS.map((mod) =>
            el('span', { class: `kb-led-item ${this.activeModifiers.has(mod) ? 'is-lit' : ''}` }, [
              el('span', { class: 'kb-led-lamp' }),
              el('span', { text: mod.toUpperCase() })
            ])
          ),
          el('span', { class: 'kb-screw', 'aria-hidden': 'true' })
        ])
      ])
    );

    const deck = el('div', { class: 'kb-deck' });

    const renderKeyButton = (def) => {
      if (def.spacer) {
        const sp = el('div', { class: 'kb-spacer' });
        sp.style.setProperty('--u', String(def.spacer));
        return sp;
      }
      const logicalId = def.aliasOf || def.id;
      const isMod = Boolean(def.isModifier);
      const isModActive = isMod && this.activeModifiers.has(logicalId);
      const hitEntries = hitMap.get(logicalId);
      const hitCount = hitEntries ? hitEntries.size : 0;
      const isSelected = this.selectedKey === logicalId;
      const isLit = hitCount > 0;

      const btn = el('button', {
        type: 'button',
        class: [
          'kb-key',
          def.sub ? 'has-sub' : '',
          isMod ? `kb-key-mod mod-${logicalId.toLowerCase()}` : '',
          isModActive ? 'is-mod-on' : '',
          isLit || isMod ? 'has-entries' : 'is-dimmed',
          this.activeModifiers.size > 0 && hitCount > 0 ? 'is-combo-lit' : '',
          isSelected ? 'is-selected' : '',
          this.pressedKeys.has(logicalId) ? 'is-physical-pressed' : ''
        ].filter(Boolean).join(' '),
        dataset: { keyId: logicalId },
        title: `${def.label}${hitCount ? ` (${hitCount}件)` : ''}`,
        onClick: () => {
          sound.playKeyClick(0.95 + Math.random() * 0.16);
          if (isMod && (this.selectedKey === logicalId || this.activeModifiers.size > 0)) {
            if (this.activeModifiers.has(logicalId)) this.activeModifiers.delete(logicalId);
            else this.activeModifiers.add(logicalId);
          } else {
            this.selectedKey = logicalId;
          }
          this.render(container);
        }
      }, [
        def.sub ? el('span', { class: 'kb-key-sub', text: def.sub }) : null,
        el('span', { class: 'kb-key-main', text: def.label }),
        hitCount > 0
          ? el('span', { class: 'kb-key-badge', text: String(hitCount) })
          : null
      ]);
      btn.style.setProperty('--u', String(def.w || 1));
      return btn;
    };

    const mainBoard = el('div', { class: 'kb-main-board' }, [
      el('div', { class: 'kb-row kb-fn-row' }, layout.fnRow.map(renderKeyButton)),
      ...layout.mainRows.map((row) => el('div', { class: 'kb-row' }, row.map(renderKeyButton)))
    ]);

    const sideBoard = el('div', { class: 'kb-side-board' }, [
      el('div', { class: 'kb-side-title', text: 'NAV / EDIT' }),
      ...layout.navCluster.map((row) => el('div', { class: 'kb-row kb-nav-row' }, row.map(renderKeyButton))),
      el('div', { class: 'kb-side-title', text: 'POINTER' }),
      el('div', { class: 'kb-row kb-pointer-row' }, layout.pointerKeys.map((pk) => renderKeyButton({ ...pk, w: 1.5 })))
    ]);

    deck.appendChild(mainBoard);
    deck.appendChild(sideBoard);
    chassis.appendChild(deck);
    deckScroll.appendChild(chassis);

    container.appendChild(el('p', { class: 'kb-scroll-hint', text: '← 左右にスクロールして全キー・ナビゲーションキーを見られます →' }));
    container.appendChild(deckScroll);
    container.appendChild(this._renderInspectorPanel(hitMap));
  }

  _renderInspectorPanel(hitMap) {
    const kid = this.selectedKey;
    const panel = el('section', { class: 'kb-inspector' });

    if (!kid) {
      panel.appendChild(el('p', { class: 'kb-inspector-empty', text: '上のキーボードからキーを選択してください。' }));
      return panel;
    }

    const activeModList = [...this.activeModifiers];
    const readable = keyIdToReadableLabel(kid);
    const comboDisplay = activeModList.length > 0 && !activeModList.includes(kid)
      ? [...activeModList, readable].join('+')
      : readable;

    const matchedIds = activeModList.length > 0
      ? [...(hitMap.get(kid) || [])]
      : [...(this.db.keyboardIndex.byKey.get(kid) || [])];

    const singleDocs = this.db.keyboardIndex.singleKeyDocs.get(kid) || new Set();
    const matchedEntries = matchedIds
      .map((id) => this.db.entryMap.get(id))
      .filter(Boolean)
      .sort((a, b) => {
        const aSingle = singleDocs.has(a.id) ? 0 : 1;
        const bSingle = singleDocs.has(b.id) ? 0 : 1;
        return aSingle - bSingle || a.level - b.level;
      });

    panel.appendChild(
      el('div', { class: 'kb-inspector-head' }, [
        el('div', { class: 'kb-inspector-combo' }, [
          createShortcutCombo(comboDisplay, 'lg'),
          el('div', {}, [
            el('h2', { class: 'kb-inspector-title', text: `「${comboDisplay}」に関連する操作` }),
            el('p', {
              class: 'kb-inspector-sub',
              text: activeModList.length > 0
                ? `${activeModList.join(' + ')} との組み合わせで ${matchedEntries.length} 件登録されています`
                : `単体解説と組み合わせショートカット合計 ${matchedEntries.length} 件`
            })
          ])
        ]),
        activeModList.length > 0
          ? el('button', {
              type: 'button',
              class: 'btn-secondary btn-sm',
              text: `${readable} を使う全ショートカットを見る`,
              onClick: () => {
                sound.playKeyClick(1.0);
                this.activeModifiers.clear();
                this.render(this.root);
              }
            })
          : null
      ])
    );

    if (matchedEntries.length === 0) {
      panel.appendChild(
        el('div', { class: 'empty-state empty-state-sm' }, [
          el('p', { text: `「${comboDisplay}」の登録操作はありません。光っているキーを選ぶか、修飾キーの条件を変更してみてください。` })
        ])
      );
      return panel;
    }

    panel.appendChild(
      el('div', { class: 'entry-grid' },
        matchedEntries.map((entry) =>
          createEntryCard({
            entry,
            db: this.db,
            store: this.store,
            onOpen: (id) => this.onOpenDetail(id),
            matchReason: singleDocs.has(entry.id) ? 'キー解説' : ''
          })
        )
      )
    );
    return panel;
  }
}
