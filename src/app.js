// PCGuide メインアプリケーション（ハードウェア操作盤シェル・ルーティング・音響・PWA・同期URL処理）
import { loadDatabase } from './dataLoader.js';
import { LearningStore } from './store.js';
import { sound } from './sound.js';
import { el, clearNode, createSvgIcon } from './keycaps.js';
import { showToast } from './views/components.js';
import { DetailModal } from './views/detailModal.js';
import { SearchView } from './views/searchView.js';
import { DiscoverView } from './views/discoverView.js';
import { KeyboardView } from './views/keyboardView.js';
import { CategoriesView } from './views/categoriesView.js';
import { PracticeView } from './views/practiceView.js';
import { LibraryView } from './views/libraryView.js';

const NAV_ITEMS = [
  { id: 'search',     label: 'さがす',     icon: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.35-4.35' },
  { id: 'discover',   label: '発見',       icon: 'M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z' },
  { id: 'keyboard',   label: 'キーボード', icon: 'M3 6h18v12H3z M7 10h.01 M11 10h.01 M15 10h.01 M17 10h.01 M7 14h10' },
  { id: 'categories', label: '分野',       icon: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z' },
  { id: 'practice',   label: '練習',       icon: 'M9 11l3 3L22 4 M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11' },
  { id: 'library',    label: '記録・同期', icon: 'M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z' }
];

class PCGuideApp {
  constructor() {
    this.store = new LearningStore();
    this.db = null;
    this.activeTab = 'search';
    this.views = {};
    this.detailModal = null;
    this.mainHost = null;
    this.ledMeterEl = null;
    this.soundBtnEl = null;
    this.styleBtnEl = null;
    this.deferredInstallPrompt = null;
  }

  async init() {
    this.applyTheme(this.store.state.prefs.theme || 'auto');
    this.applyVisualStyle(this.store.state.prefs.visualStyle || 'soft');
    sound.setEnabled(this.store.state.prefs.soundEnabled !== false);
    this._registerServiceWorker();
    this._listenPwaInstall();

    try {
      this.db = await loadDatabase('./data/manifest.json');
    } catch (err) {
      this._renderBootError(err);
      return;
    }

    this._initViews();
    this._handleIncomingSyncHash();
    this._buildShell();
    this._bindGlobalShortcuts();
    this._applyRouteFromHash();

    window.addEventListener('hashchange', () => {
      if (this._handleIncomingSyncHash()) {
        this._renderCurrentView();
        return;
      }
      this._applyRouteFromHash();
    });

    this.store.subscribe(() => {
      this._updateLedMeter();
    });
  }

  applyTheme(mode) {
    const root = document.documentElement;
    if (mode === 'light' || mode === 'dark') {
      root.dataset.theme = mode;
    } else {
      delete root.dataset.theme;
    }
  }

  applyVisualStyle(style) {
    const normalized = style === 'atlas' ? 'atlas' : 'soft';
    document.documentElement.dataset.style = normalized;
    if (this.styleBtnEl) {
      this.styleBtnEl.textContent = normalized === 'soft' ? '◫' : '▣';
      this.styleBtnEl.title = normalized === 'soft'
        ? '造形: マイルド立体（クリックで現行ハード操作盤へ）'
        : '造形: 現行ハード操作盤（クリックでマイルド立体へ）';
    }
  }

  _initViews() {
    this.detailModal = new DetailModal({
      db: this.db,
      store: this.store,
      onNavigateKeyboard: ({ modifiers, selectedKey }) => {
        this.views.keyboard.focusKey({ modifiers, selectedKey });
        this.switchTab('keyboard');
      },
      onNavigatePractice: (entryId) => {
        this.views.practice.startSinglePractice(entryId);
        this.switchTab('practice');
      },
      onNavigateCategory: (categoryId) => {
        this.views.categories.openCategory(categoryId);
        this.switchTab('categories');
      },
      onCloseRefresh: () => {
        this._renderCurrentView();
      }
    });

    this.views = {
      search: new SearchView({
        db: this.db,
        store: this.store,
        onOpenDetail: (id) => {
          sound.playKeyClick(1.1);
          this.detailModal.open(id);
        },
        onSwitchTab: (tab) => this.switchTab(tab)
      }),
      discover: new DiscoverView({
        db: this.db,
        store: this.store,
        onOpenDetail: (id) => {
          sound.playKeyClick(1.1);
          this.detailModal.open(id);
        }
      }),
      keyboard: new KeyboardView({
        db: this.db,
        store: this.store,
        onOpenDetail: (id) => {
          sound.playKeyClick(1.1);
          this.detailModal.open(id);
        }
      }),
      categories: new CategoriesView({
        db: this.db,
        store: this.store,
        onOpenDetail: (id) => {
          sound.playKeyClick(1.1);
          this.detailModal.open(id);
        }
      }),
      practice: new PracticeView({
        db: this.db,
        store: this.store,
        onOpenDetail: (id) => {
          sound.playKeyClick(1.1);
          this.detailModal.open(id);
        }
      }),
      library: new LibraryView({
        db: this.db,
        store: this.store,
        onOpenDetail: (id) => {
          sound.playKeyClick(1.1);
          this.detailModal.open(id);
        },
        onApplyTheme: (m) => this.applyTheme(m),
        onApplyVisualStyle: (s) => this.applyVisualStyle(s)
      })
    };
  }

  _handleIncomingSyncHash() {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#sync=')) return false;
    const code = decodeURIComponent(hash.slice('#sync='.length));
    try {
      const res = this.store.importSyncData(code, this.db.entries, { mode: 'merge' });
      history.replaceState(null, '', `${window.location.pathname}#library`);
      this.activeTab = 'library';
      showToast(`別端末から ${res.appliedCount} 件の習得状況を統合しました！`, 'success');
      return true;
    } catch (err) {
      showToast(`同期URLの読み込みに失敗: ${err.message}`, 'warn');
      history.replaceState(null, '', `${window.location.pathname}#search`);
      return false;
    }
  }

  _applyRouteFromHash() {
    const raw = (window.location.hash || '').replace(/^#/, '');
    if (raw.startsWith('entry=')) {
      const id = decodeURIComponent(raw.slice('entry='.length));
      this._renderCurrentView();
      if (this.db.entryMap.has(id)) this.detailModal.open(id);
      return;
    }
    const tab = NAV_ITEMS.some((n) => n.id === raw) ? raw : this.activeTab;
    this.switchTab(tab, { updateHash: false, silent: true });
  }

  switchTab(tabId, { updateHash = true, silent = false } = {}) {
    if (!this.views[tabId]) return;
    if (!silent && tabId !== this.activeTab) sound.playKeyClick(1.06);

    if (this.activeTab === 'keyboard' && tabId !== 'keyboard') {
      this.views.keyboard.detachPhysicalKeyboard();
    }
    if (this.activeTab === 'practice' && tabId !== 'practice') {
      this.views.practice.detachKeyHandler();
    }

    this.activeTab = tabId;
    if (updateHash && window.location.hash !== `#${tabId}`) {
      history.replaceState(null, '', `#${tabId}`);
    }

    this._updateNavActiveState();
    this._renderCurrentView();

    if (tabId === 'keyboard') this.views.keyboard.attachPhysicalKeyboard();
    if (tabId === 'practice') this.views.practice.attachKeyHandler();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  _renderCurrentView() {
    if (!this.mainHost) return;
    this.views[this.activeTab].render(this.mainHost);
    this._updateLedMeter();
  }

  _buildShell() {
    const appRoot = document.getElementById('app');
    clearNode(appRoot);

    const soundOn = this.store.state.prefs.soundEnabled !== false;

    // Top Hardware Command Console
    const topConsole = el('header', { class: 'top-console' }, [
      el('div', { class: 'top-console-inner' }, [
        el('button', {
          type: 'button',
          class: 'brand-box',
          'aria-label': 'PCGuide トップへ戻る',
          onClick: () => this.switchTab('search')
        }, [
          el('div', { class: 'brand-mark', text: 'K' }),
          el('div', {}, [
            el('div', { class: 'brand-name', text: 'PCGUIDE // ATLAS' }),
            el('div', { class: 'brand-sub', text: `${this.db.entries.length} KEYS & PLAYBOOKS` })
          ])
        ]),

        el('nav', { class: 'console-nav', 'aria-label': 'メインナビゲーション' },
          NAV_ITEMS.map((item) =>
            el('button', {
              type: 'button',
              class: `nav-btn ${this.activeTab === item.id ? 'is-active' : ''}`,
              dataset: { tab: item.id },
              onClick: () => this.switchTab(item.id)
            }, [
              createSvgIcon(item.icon, 16),
              el('span', { text: item.label })
            ])
          )
        ),

        el('div', { class: 'console-tools' }, [
          (this.ledMeterEl = el('button', {
            type: 'button',
            class: 'led-meter',
            title: '習得進捗・記録画面を開く',
            onClick: () => this.switchTab('library')
          })),
          (this.soundBtnEl = el('button', {
            type: 'button',
            class: `tool-switch ${soundOn ? '' : 'is-muted'}`,
            'aria-label': soundOn ? '打鍵音をオフにする' : '打鍵音をオンにする',
            title: soundOn ? '静音タクタイル打鍵音 ON' : '打鍵音 OFF',
            text: soundOn ? '♪' : '✕',
            onClick: () => {
              const next = !(this.store.state.prefs.soundEnabled !== false);
              this.store.setPref('soundEnabled', next);
              sound.setEnabled(next);
              if (next) sound.playKeyClick(1.15);
              this.soundBtnEl.classList.toggle('is-muted', !next);
              this.soundBtnEl.textContent = next ? '♪' : '✕';
              showToast(next ? '静音タクタイル打鍵音 ON' : '打鍵音 OFF');
            }
          })),
          el('button', {
            type: 'button',
            class: 'tool-switch',
            'aria-label': 'ライト・ダークテーマ切替',
            title: 'テーマ切替（スタジオ明 / コックピット暗）',
            text: '◐',
            onClick: () => {
              sound.playKeyClick(0.92);
              const cur = this.store.state.prefs.theme || 'auto';
              const next = cur === 'dark' ? 'light' : 'dark';
              this.store.setPref('theme', next);
              this.applyTheme(next);
              showToast(next === 'dark' ? '夜間コックピット（ダーク）に切替' : 'スタジオ（ライト）に切替');
            }
          }),
          (this.styleBtnEl = el('button', {
            type: 'button',
            class: 'tool-switch',
            'aria-label': 'デザイン造形切替',
            title: (this.store.state.prefs.visualStyle || 'soft') === 'soft'
              ? '造形: マイルド立体（クリックで現行ハード操作盤へ）'
              : '造形: 現行ハード操作盤（クリックでマイルド立体へ）',
            text: (this.store.state.prefs.visualStyle || 'soft') === 'soft' ? '◫' : '▣',
            onClick: () => {
              sound.playKeyClick(1.05);
              const cur = this.store.state.prefs.visualStyle || 'soft';
              const next = cur === 'soft' ? 'atlas' : 'soft';
              this.store.setPref('visualStyle', next);
              this.applyVisualStyle(next);
              showToast(next === 'soft' ? 'マイルド立体（2番スタイル）に切替' : '現行ハード操作盤スタイルに切替');
            }
          }))
        ])
      ])
    ]);

    // Main Workspace
    this.mainHost = el('main', { class: 'main-content', id: 'main-content' });

    // Mobile Pocket Bottom Dock
    const bottomNav = el('nav', { class: 'bottom-nav', 'aria-label': 'モバイルナビゲーション' },
      NAV_ITEMS.map((item) =>
        el('button', {
          type: 'button',
          class: `bottom-nav-btn ${this.activeTab === item.id ? 'is-active' : ''}`,
          dataset: { tab: item.id },
          onClick: () => this.switchTab(item.id)
        }, [
          createSvgIcon(item.icon, 20),
          el('span', { text: item.label })
        ])
      )
    );

    appRoot.appendChild(topConsole);
    appRoot.appendChild(this.mainHost);
    appRoot.appendChild(bottomNav);

    window.addEventListener('offline', () => {
      showToast('オフライン動作中（全241項目閲覧可能）');
    });

    this._updateLedMeter();
  }

  _updateNavActiveState() {
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === this.activeTab);
    });
  }

  _updateLedMeter() {
    if (!this.ledMeterEl || !this.db) return;
    const s = this.store.getSummary(this.db.entries);
    clearNode(this.ledMeterEl);
    const totalDots = 8;
    const litDots = s.mastered > 0 ? Math.max(1, Math.round((s.percent / 100) * totalDots)) : 0;
    const dots = el('span', { class: 'led-dots', 'aria-hidden': 'true' },
      Array.from({ length: totalDots }, (_, i) =>
        el('span', { class: `led-dot ${i < litDots ? 'is-on' : ''}` })
      )
    );
    this.ledMeterEl.appendChild(dots);
    this.ledMeterEl.appendChild(el('span', { class: 'led-meter-text', text: `${s.mastered}/${s.total}` }));
  }

  _bindGlobalShortcuts() {
    window.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        if (this.detailModal?.isOpen()) {
          ev.preventDefault();
          this.detailModal.close();
        }
        return;
      }

      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        if (this.detailModal?.isOpen()) this.detailModal.close();
        this.switchTab('search');
        requestAnimationFrame(() => this.views.search.focusInput());
        return;
      }

      if (
        ev.key === '/' &&
        !ev.ctrlKey && !ev.metaKey && !ev.altKey &&
        !(ev.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) &&
        !this.detailModal?.isOpen() &&
        this.activeTab !== 'keyboard' &&
        !(this.activeTab === 'practice' && this.views.practice.session)
      ) {
        ev.preventDefault();
        this.switchTab('search');
        requestAnimationFrame(() => this.views.search.focusInput());
      }
    });
  }

  _registerServiceWorker() {
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  _listenPwaInstall() {
    window.addEventListener('beforeinstallprompt', (ev) => {
      ev.preventDefault();
      this.deferredInstallPrompt = ev;
    });
  }

  _renderBootError(err) {
    const appRoot = document.getElementById('app');
    clearNode(appRoot);
    const isFileProtocol = window.location.protocol === 'file:';
    appRoot.appendChild(
      el('div', { class: 'boot-error-card' }, [
        el('h1', { text: 'データベースを読み込めませんでした' }),
        el('p', { text: err?.message || '不明なエラー' }),
        isFileProtocol
          ? el('div', { class: 'boot-error-help' }, [
              el('p', {
                text: 'ブラウザのセキュリティ仕様により、index.html を file:// で直接開くと data/manifest.json の fetch がブロックされます。'
              }),
              el('p', {
                text: 'フォルダ内の Start-PCGuide.cmd をダブルクリックして起動するか、GitHub Pages 等の静的Webサーバー経由で開いてください。'
              })
            ])
          : null,
        el('button', {
          type: 'button',
          class: 'btn-primary',
          text: '再読み込み',
          onClick: () => window.location.reload()
        })
      ])
    );
  }
}

const app = new PCGuideApp();
app.init();
