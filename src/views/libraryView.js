// マイ記録・お気に入り・習得状況・端末間同期（コード/QR/JSON）・環境設定ビュー
import { el, clearNode } from '../keycaps.js';
import { createEntryCard, getCategoryMeta, showToast } from './components.js';
import { createQrSvgElement } from '../qr.js';

export class LibraryView {
  constructor({ db, store, onOpenDetail, onApplyTheme, onApplyVisualStyle }) {
    this.db = db;
    this.store = store;
    this.onOpenDetail = onOpenDetail;
    this.onApplyTheme = onApplyTheme;
    this.onApplyVisualStyle = onApplyVisualStyle;
    this.subTab = 'lists'; // 'lists' | 'sync' | 'setup'
    this.listFilter = 'favorite'; // 'favorite' | 'learning' | 'mastered' | 'due' | 'notes' | 'recent'
    this.root = null;
  }

  render(container) {
    this.root = container;
    clearNode(container);

    const summary = this.store.getSummary(this.db.entries);

    container.appendChild(
      el('section', { class: 'view-header' }, [
        el('div', {}, [
          el('div', { class: 'search-kicker', text: 'PERSONAL LOG & SYNC // 進捗と端末同期' }),
          el('h1', { class: 'page-title', text: 'マイ記録・端末同期' }),
          el('p', {
            class: 'page-subtitle',
            text: 'お気に入り・習得状況・メモの管理と、PC↔iPhone間の学習状態同期を行えます。'
          })
        ]),
        el('div', { class: 'segmented-control' }, [
          { id: 'lists', label: '習得・リスト' },
          { id: 'sync', label: 'PC↔iPhone同期' },
          { id: 'setup', label: '設定・PWA・起動' }
        ].map((t) =>
          el('button', {
            type: 'button',
            class: `seg-btn ${this.subTab === t.id ? 'is-active' : ''}`,
            text: t.label,
            onClick: () => {
              this.subTab = t.id;
              this.render(container);
            }
          })
        ))
      ])
    );

    // Dashboard KPI Strip
    container.appendChild(
      el('section', { class: 'kpi-grid' }, [
        this._kpiCard('習得済み', `${summary.mastered}`, `/ ${summary.total} (${summary.percent}%)`, 'accent-green'),
        this._kpiCard('練習中', `${summary.learning}`, '定着トレーニング中', 'accent-blue'),
        this._kpiCard('お気に入り', `${summary.favorites}`, 'すぐ引き出せる定番', 'accent-amber'),
        this._kpiCard('初耳発見', `${summary.discovered}`, `連続 ${this.store.state.stats.streakDays || 0} 日`, 'accent-purple')
      ])
    );

    if (this.subTab === 'lists') {
      container.appendChild(this._renderListsPanel());
    } else if (this.subTab === 'sync') {
      container.appendChild(this._renderSyncPanel());
    } else {
      container.appendChild(this._renderSetupPanel());
    }
  }

  _kpiCard(label, main, sub, cls) {
    return el('div', { class: `kpi-card ${cls}` }, [
      el('span', { class: 'kpi-label', text: label }),
      el('strong', { class: 'kpi-value', text: main }),
      el('span', { class: 'kpi-sub', text: sub })
    ]);
  }

  _renderListsPanel() {
    const wrap = el('div', { class: 'library-lists-wrap' });

    // Category mastery mini bars
    const masteryPanel = el('section', { class: 'panel-card' }, [
      el('h2', { class: 'panel-title', text: '分野別の習得進捗' }),
      el('div', { class: 'cat-progress-grid' },
        this.db.taxonomy.categories.map((cat) => {
          const list = this.db.entriesByCategory.get(cat.id) || [];
          const done = list.filter((e) => this.store.getItem(e.id).status === 'mastered').length;
          const pct = list.length ? Math.round((done / list.length) * 100) : 0;
          const meta = getCategoryMeta(cat.id);
          const row = el('div', { class: 'cat-prog-row' }, [
            el('div', { class: 'cat-prog-top' }, [
              el('span', { text: cat.label }),
              el('span', { class: 'cat-prog-num', text: `${done}/${list.length}` })
            ]),
            el('div', { class: 'progress-track' }, [
              (() => {
                const fill = el('div', { class: 'progress-fill' });
                fill.style.width = `${pct}%`;
                fill.style.background = meta.accent;
                return fill;
              })()
            ])
          ]);
          return row;
        })
      )
    ]);
    wrap.appendChild(masteryPanel);

    // Filtered item list
    const dueSet = new Set(this.store.getDueReviewIds(this.db.entries));
    const tabDefs = [
      { id: 'favorite', label: '★ お気に入り' },
      { id: 'learning', label: '練習中' },
      { id: 'due', label: `復習待ち (${dueSet.size})` },
      { id: 'mastered', label: '習得済み' },
      { id: 'notes', label: 'メモあり' },
      { id: 'recent', label: '最近見た項目' }
    ];

    let items = [];
    if (this.listFilter === 'favorite') {
      items = this.db.entries.filter((e) => this.store.getItem(e.id).favorite);
    } else if (this.listFilter === 'learning') {
      items = this.db.entries.filter((e) => this.store.getItem(e.id).status === 'learning');
    } else if (this.listFilter === 'mastered') {
      items = this.db.entries.filter((e) => this.store.getItem(e.id).status === 'mastered');
    } else if (this.listFilter === 'due') {
      items = this.db.entries.filter((e) => dueSet.has(e.id));
    } else if (this.listFilter === 'notes') {
      items = this.db.entries.filter((e) => this.store.getItem(e.id).note.length > 0);
    } else if (this.listFilter === 'recent') {
      items = this.store.state.recentIds.map((id) => this.db.entryMap.get(id)).filter(Boolean);
    }

    const listPanel = el('section', { class: 'panel-card' }, [
      el('div', { class: 'chip-scroller' },
        tabDefs.map((td) =>
          el('button', {
            type: 'button',
            class: `filter-chip ${this.listFilter === td.id ? 'is-active' : ''}`,
            text: td.label,
            onClick: () => {
              this.listFilter = td.id;
              this.render(this.root);
            }
          })
        )
      ),
      items.length === 0
        ? el('div', { class: 'empty-state empty-state-sm' }, [
            el('p', { text: 'このリストにはまだ項目がありません。気になる操作に ★ を付けたり、発見モードで探索してみましょう。' })
          ])
        : el('div', { class: 'entry-grid' },
            items.map((entry) =>
              createEntryCard({
                entry,
                db: this.db,
                store: this.store,
                onOpen: (id) => this.onOpenDetail(id)
              })
            )
          )
    ]);
    wrap.appendChild(listPanel);
    return wrap;
  }

  _renderSyncPanel() {
    const syncCode = this.store.exportSyncCode(this.db.entries, { includeNotes: true });
    const compactCode = this.store.exportSyncCode(this.db.entries, { includeNotes: false });

    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const syncUrl = `${baseUrl}#sync=${compactCode}`;
    const qrSvg = createQrSvgElement(syncUrl, { pixelSize: 196 });

    const codeBox = el('textarea', {
      class: 'sync-textarea',
      rows: '3',
      readonly: true,
      'aria-label': '書き出し用同期コード'
    });
    codeBox.value = syncCode;

    const importBox = el('textarea', {
      class: 'sync-textarea',
      rows: '3',
      placeholder: '別端末からコピーした同期コード（PCG1....）またはJSONバックアップをここに貼り付け',
      'aria-label': '取り込み用同期コード'
    });

    const fileInput = el('input', {
      type: 'file',
      accept: '.json,application/json',
      hidden: true,
      onChange: async () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          const res = this.store.importSyncData(text, this.db.entries, { mode: 'merge' });
          showToast(`JSONから ${res.appliedCount} 件をマージしました`, 'success');
          this.render(this.root);
        } catch (err) {
          showToast(`読み込み失敗: ${err.message}`, 'warn');
        }
      }
    });

    return el('div', { class: 'sync-grid' }, [
      // Card 1: QR & URL Sync
      el('section', { class: 'panel-card' }, [
        el('h2', { class: 'panel-title', text: '1. QRコードでPC ↔ iPhone即時同期' }),
        el('p', {
          class: 'panel-desc',
          text: '別の端末のカメラでこのQRコードを読み取って開くだけで、習得状況・お気に入り・発見履歴が安全に統合（マージ）されます。'
        }),
        el('div', { class: 'qr-card-body' }, [
          qrSvg
            ? el('div', { class: 'qr-frame' }, [qrSvg])
            : el('p', { class: 'panel-desc', text: '項目数が多いため、下の「同期コードコピー」または「JSON保存」をご利用ください。' }),
          el('div', { class: 'qr-actions' }, [
            el('button', {
              type: 'button',
              class: 'btn-primary btn-sm',
              text: '同期URLをコピー',
              onClick: async () => {
                try {
                  await navigator.clipboard.writeText(syncUrl);
                  showToast('同期URLをコピーしました（iCloudメモやAirDropで送れます）', 'success');
                } catch {
                  showToast('クリップボードへコピーできませんでした', 'warn');
                }
              }
            }),
            el('p', {
              class: 'panel-note',
              text: '※ 同期URL/QRは習得状態・お気に入り・発見履歴を軽量に含みます。メモも含めて完全同期する場合は右の同期コードまたはJSONをご利用ください。'
            })
          ])
        ])
      ]),

      // Card 2: Sync Code & JSON
      el('section', { class: 'panel-card' }, [
        el('h2', { class: 'panel-title', text: '2. 同期コード・JSONファイルで受け渡し' }),
        el('p', {
          class: 'panel-desc',
          text: 'サーバーやログイン不要。コードをコピーして別端末に貼り付けるだけで、両端末の進捗を損なわずマージします。'
        }),
        el('label', { class: 'sync-label', text: 'この端末の同期コード（メモ込み）' }),
        codeBox,
        el('div', { class: 'btn-row' }, [
          el('button', {
            type: 'button',
            class: 'btn-secondary btn-sm',
            text: '同期コードをコピー',
            onClick: async () => {
              try {
                await navigator.clipboard.writeText(syncCode);
                showToast('同期コードをコピーしました', 'success');
              } catch {
                codeBox.select();
                showToast('選択しました。Ctrl+Cでコピーしてください');
              }
            }
          }),
          el('button', {
            type: 'button',
            class: 'btn-secondary btn-sm',
            text: 'JSONファイル保存',
            onClick: () => {
              const blob = new Blob([this.store.exportJsonBackup()], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `pcguide-progress-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              URL.revokeObjectURL(a.href);
              showToast('バックアップJSONを保存しました', 'success');
            }
          })
        ]),
        el('hr', { class: 'panel-divider' }),
        el('label', { class: 'sync-label', text: '他端末のコードを取り込む' }),
        importBox,
        el('div', { class: 'btn-row' }, [
          el('button', {
            type: 'button',
            class: 'btn-primary btn-sm',
            text: '賢く統合（マージ）',
            onClick: () => {
              try {
                const res = this.store.importSyncData(importBox.value, this.db.entries, { mode: 'merge' });
                showToast(`${res.appliedCount} 件の学習データを統合しました`, 'success');
                this.render(this.root);
              } catch (err) {
                showToast(`取り込みエラー: ${err.message}`, 'warn');
              }
            }
          }),
          el('button', {
            type: 'button',
            class: 'btn-ghost btn-sm',
            text: 'JSONファイルから読込',
            onClick: () => fileInput.click()
          }),
          fileInput
        ])
      ])
    ]);
  }

  _renderSetupPanel() {
    const theme = this.store.state.prefs.theme || 'auto';
    const visualStyle = this.store.state.prefs.visualStyle || 'soft';
    const layout = this.store.state.prefs.keyboardLayout || 'jis';
    const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

    return el('div', { class: 'sync-grid' }, [
      el('section', { class: 'panel-card' }, [
        el('h2', { class: 'panel-title', text: '表示・キーボード設定' }),
        el('div', { class: 'setting-row' }, [
          el('span', { text: 'デザイン造形' }),
          el('div', { class: 'segmented-control' }, [
            { id: 'soft', label: 'マイルド立体 (2)' },
            { id: 'atlas', label: 'ハード操作盤 (現行)' }
          ].map((opt) =>
            el('button', {
              type: 'button',
              class: `seg-btn ${visualStyle === opt.id ? 'is-active' : ''}`,
              text: opt.label,
              onClick: () => {
                this.store.setPref('visualStyle', opt.id);
                if (this.onApplyVisualStyle) this.onApplyVisualStyle(opt.id);
                this.render(this.root);
              }
            })
          ))
        ]),
        el('div', { class: 'setting-row' }, [
          el('span', { text: 'テーマ' }),
          el('div', { class: 'segmented-control' }, [
            { id: 'auto', label: 'OS連動' },
            { id: 'light', label: 'ライト' },
            { id: 'dark', label: 'ダーク' }
          ].map((opt) =>
            el('button', {
              type: 'button',
              class: `seg-btn ${theme === opt.id ? 'is-active' : ''}`,
              text: opt.label,
              onClick: () => {
                this.store.setPref('theme', opt.id);
                this.onApplyTheme(opt.id);
                this.render(this.root);
              }
            })
          ))
        ]),
        el('div', { class: 'setting-row' }, [
          el('span', { text: '既定のキーボード配列' }),
          el('div', { class: 'segmented-control' }, [
            { id: 'jis', label: 'JIS (日本語)' },
            { id: 'us', label: 'US (英語)' }
          ].map((opt) =>
            el('button', {
              type: 'button',
              class: `seg-btn ${layout === opt.id ? 'is-active' : ''}`,
              text: opt.label,
              onClick: () => {
                this.store.setPref('keyboardLayout', opt.id);
                this.render(this.root);
              }
            })
          ))
        ]),
        el('hr', { class: 'panel-divider' }),
        el('div', { class: 'setting-row' }, [
          el('span', { text: '収録データベース情報' }),
          el('span', {
            class: 'meta-chip',
            text: `v${this.db.manifest.data_version} / ${this.db.manifest.updated_on} / ${this.db.entries.length}項目`
          })
        ]),
        el('div', { class: 'setting-row' }, [
          el('span', { text: 'PWAスタンドアロン状態' }),
          el('span', { class: 'meta-chip', text: isStandalone ? 'アプリとして起動中' : 'ブラウザタブで表示中' })
        ]),
        el('div', { class: 'btn-row', style: 'margin-top: 16px;' }, [
          el('button', {
            type: 'button',
            class: 'btn-danger-ghost btn-sm',
            text: 'この端末の学習記録を初期化',
            onClick: () => {
              if (window.confirm('この端末に保存されている習得状況・お気に入り・メモをすべて初期化しますか？')) {
                this.store.resetAll();
                showToast('学習記録を初期化しました');
                this.render(this.root);
              }
            }
          })
        ])
      ]),

      el('section', { class: 'panel-card' }, [
        el('h2', { class: 'panel-title', text: 'iPhone単体利用（PWA）＆ Windows高速呼び出し' }),
        el('div', { class: 'guide-block' }, [
          el('h3', { text: 'iPhoneでPC電源OFFでも使う（PWA）' }),
          el('ol', { class: 'guide-ol' }, [
            el('li', { text: '本プロジェクトのフォルダ一式を GitHub Pages / Cloudflare Pages 等の静的ホスティングへ公開（またはローカル起動URLへアクセス）。' }),
            el('li', { text: 'iPhoneのSafariで開き、共有ボタン →「ホーム画面に追加」をタップ。' }),
            el('li', { text: 'Service Workerが全241項目とアプリ本体をキャッシュするため、以後はPC起動不要・オフラインでも全機能が動作します。' })
          ])
        ]),
        el('div', { class: 'guide-block' }, [
          el('h3', { text: 'Windowsで作業中にショートカットで即呼び出し' }),
          el('ol', { class: 'guide-ol' }, [
            el('li', { text: 'Start-PCGuide.cmd を実行するとローカル配信＆ブラウザ表示が立ち上がります。' }),
            el('li', { text: '同梱の tools/Register-GlobalShortcut.ps1 を実行すると、Ctrl+Alt+K でEdge/Chromeのアプリ枠なしウィンドウとして即呼び出しできます。' }),
            el('li', { text: 'より高速なトグル表示には同梱の tools/PCGuide-Hotkey.ahk（AutoHotkey v2）も利用できます。' })
          ])
        ]),
        el('div', { class: 'guide-block' }, [
          el('h3', { text: 'アプリ内キーボードショートカット（PC）' }),
          el('ul', { class: 'guide-ol' }, [
            el('li', { text: '/ または Ctrl+K : どの画面からでも即座に逆引き検索へフォーカス' }),
            el('li', { text: '↑ / ↓ と Enter : 検索結果を選択して詳細を開く' }),
            el('li', { text: 'Esc : 詳細シートや検索フォーカスを閉じる' })
          ])
        ])
      ])
    ]);
  }
}
