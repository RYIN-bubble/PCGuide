// クイズ・間隔反復復習・実践ショートカット道場（PC物理打鍵＋画面キーボード両対応）
import { el, clearNode, createShortcutCombo, parseShortcutString } from '../keycaps.js';
import {
  tokenToKeyId,
  keyboardEventToKeyId,
  isBrowserReservedCombo,
  keyIdToReadableLabel,
  MODIFIER_IDS
} from '../keyboardData.js';
import { showToast } from './components.js';
import { sound } from '../sound.js';

export class PracticeView {
  constructor({ db, store, onOpenDetail }) {
    this.db = db;
    this.store = store;
    this.onOpenDetail = onOpenDetail;

    this.mode = 'dojo'; // 'dojo' | 'quiz-goal' | 'quiz-key'
    this.scope = 'smart'; // 'smart' | 'due' | 'favorite' | 'all' | category_id
    this.session = null;
    this.root = null;
    this._boundKeyDown = null;
  }

  startSinglePractice(entryId) {
    const entry = this.db.entryMap.get(entryId);
    if (!entry) return;
    if (entry.inputs?.length) {
      this.mode = 'dojo';
      this._startDojoSession([entry]);
    } else {
      this.mode = 'quiz-goal';
      this._startQuizSession([entry]);
    }
    if (this.root) this.render(this.root);
  }

  attachKeyHandler() {
    this.detachKeyHandler();
    this._boundKeyDown = (ev) => {
      if (!this.session || this.session.type !== 'dojo' || this.session.answered || this.session.finished) return;
      if (document.body.classList.contains('modal-open')) return;
      if (ev.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) return;

      const q = this.session.questions[this.session.index];
      if (!q) return;

      const kid = keyboardEventToKeyId(ev);
      if (!kid || MODIFIER_IDS.includes(kid)) return;

      // OS/ブラウザ予約キー以外は実打鍵で即判定
      if (!q.isReserved) {
        ev.preventDefault();
        const pressedMods = new Set();
        if (ev.ctrlKey) pressedMods.add('Ctrl');
        if (ev.shiftKey) pressedMods.add('Shift');
        if (ev.altKey) pressedMods.add('Alt');
        if (ev.metaKey) pressedMods.add('Win');
        this._submitDojoAttempt(pressedMods, kid);
      }
    };
    window.addEventListener('keydown', this._boundKeyDown);
  }

  detachKeyHandler() {
    if (this._boundKeyDown) window.removeEventListener('keydown', this._boundKeyDown);
    this._boundKeyDown = null;
  }

  _pickEntries(requireInputs = false, count = 8) {
    let pool = this.db.entries.filter((e) => !requireInputs || (e.inputs && e.inputs.length > 0));
    if (requireInputs) {
      // マウス専用や2ストロークは除外または単一ストロークキーボード操作を優先
      pool = pool.filter((e) => {
        const st = parseShortcutString(e.inputs[0]);
        if (st.length !== 1) return false;
        const ids = st[0].map(tokenToKeyId).filter(Boolean);
        return ids.length > 0 && !ids.includes('Click') && !ids.includes('MiddleClick');
      });
    }

    if (this.scope === 'due') {
      const dueSet = new Set(this.store.getDueReviewIds(this.db.entries));
      const due = pool.filter((e) => dueSet.has(e.id));
      if (due.length > 0) pool = due;
    } else if (this.scope === 'favorite') {
      const fav = pool.filter((e) => this.store.getItem(e.id).favorite);
      if (fav.length > 0) pool = fav;
    } else if (this.scope === 'smart') {
      // 復習待ち → 練習中 → 未学習の順で優先出題
      const dueSet = new Set(this.store.getDueReviewIds(this.db.entries));
      const weighted = [
        ...shuffle(pool.filter((e) => dueSet.has(e.id))),
        ...shuffle(pool.filter((e) => !dueSet.has(e.id) && this.store.getItem(e.id).status === 'learning')),
        ...shuffle(pool.filter((e) => !dueSet.has(e.id) && this.store.getItem(e.id).status === 'unseen')),
        ...shuffle(pool.filter((e) => !dueSet.has(e.id) && this.store.getItem(e.id).status === 'mastered'))
      ];
      return weighted.slice(0, Math.min(count, weighted.length));
    } else if (this.scope !== 'all') {
      const byCat = pool.filter((e) => e.category_id === this.scope);
      if (byCat.length > 0) pool = byCat;
    }

    return shuffle(pool).slice(0, Math.min(count, pool.length));
  }

  _startQuizSession(customEntries = null) {
    const isKeyMode = this.mode === 'quiz-key';
    const selected = customEntries || this._pickEntries(isKeyMode, 8);
    const distractorPool = isKeyMode
      ? this.db.entries.filter((e) => e.inputs?.length > 0)
      : this.db.entries;

    const questions = selected.map((entry) => {
      const others = shuffle(distractorPool.filter((e) => e.id !== entry.id && e.title !== entry.title))
        .slice(0, 3);
      const choices = shuffle([entry, ...others]);
      return { entry, choices, chosenId: null, isCorrect: null };
    });

    this.session = {
      type: this.mode,
      questions,
      index: 0,
      score: 0,
      combo: 0,
      answered: false,
      finished: false
    };
  }

  _startDojoSession(customEntries = null) {
    const selected = customEntries || this._pickEntries(true, 6);
    const questions = selected.map((entry) => {
      const raw = entry.inputs[0];
      const stroke = parseShortcutString(raw)[0] || [];
      const mods = new Set();
      let mainKey = null;
      for (const tok of stroke) {
        const kid = tokenToKeyId(tok);
        if (!kid) continue;
        if (MODIFIER_IDS.includes(kid) && stroke.length > 1) mods.add(kid);
        else mainKey = kid;
      }
      if (!mainKey && stroke.length === 1) mainKey = tokenToKeyId(stroke[0]);

      // 画面キーボードに並べる候補キー（正解キー＋ダミー11キー）
      const distractors = ['A', 'C', 'D', 'E', 'F', 'H', 'I', 'L', 'N', 'P', 'R', 'S', 'T', 'V', 'W', 'X', 'Z', 'F2', 'F5', 'Tab', 'Esc', 'Delete', 'Backspace', 'ArrowLeft', 'Period'];
      const keyChoices = shuffle([
        mainKey,
        ...shuffle(distractors.filter((k) => k !== mainKey)).slice(0, 11)
      ]);

      return {
        entry,
        rawInput: raw,
        targetMods: mods,
        targetKey: mainKey,
        isReserved: isBrowserReservedCombo(mods, mainKey),
        keyChoices,
        virtualMods: new Set(),
        hintLevel: 0,
        lastAttempt: null,
        isCorrect: null
      };
    });

    this.session = {
      type: 'dojo',
      questions,
      index: 0,
      score: 0,
      combo: 0,
      answered: false,
      finished: false
    };
  }

  _submitDojoAttempt(modsSet, pressedKey) {
    const q = this.session.questions[this.session.index];
    const targetMods = [...q.targetMods].sort();
    const actualMods = [...modsSet].sort();
    const ok =
      pressedKey === q.targetKey &&
      targetMods.length === actualMods.length &&
      targetMods.every((m, i) => m === actualMods[i]);

    const attemptLabel = [...actualMods, keyIdToReadableLabel(pressedKey)].join('+');
    q.lastAttempt = attemptLabel;

    if (ok) {
      q.isCorrect = true;
      this.session.answered = true;
      this.session.score++;
      this.session.combo = (this.session.combo || 0) + 1;
      sound.playSuccess();
      this.store.recordPracticeResult(q.entry.id, true, 'practice');
      showToast(this.session.combo >= 2 ? `正解！ ${this.session.combo} COMBO!` : '正解！スムーズに決まりました', 'success');
    } else {
      q.isCorrect = false;
      this.session.combo = 0;
      sound.playMiss();
      this.store.recordPracticeResult(q.entry.id, false, 'practice');
      showToast(`入力「${attemptLabel}」— もう一度かヒントを試せます`, 'warn');
    }
    this.render(this.root);
  }

  render(container) {
    this.root = container;
    clearNode(container);

    const summary = this.store.getSummary(this.db.entries);

    container.appendChild(
      el('section', { class: 'view-header' }, [
        el('div', {}, [
          el('div', { class: 'search-kicker', text: 'ARCADE DOJO // 実践トレーニング' }),
          el('h1', { class: 'page-title', text: 'クイズ・操作練習道場' }),
          el('p', {
            class: 'page-subtitle',
            text: 'PCの実打鍵でも、iPhoneの画面キーボードでも練習可能。間違えた操作は自動で復習キューに入ります。'
          })
        ]),
        el('div', { class: 'practice-stats-row' }, [
          el('span', { class: 'meta-chip', text: `復習待ち ${summary.dueReview}件` }),
          el('span', { class: 'meta-chip', text: `連続学習 ${this.store.state.stats.streakDays || 0}日` })
        ])
      ])
    );

    // Mode switcher
    container.appendChild(
      el('div', { class: 'practice-mode-cards' }, [
        {
          id: 'dojo',
          title: '実践ショートカット道場',
          desc: 'お題の操作を実際にキー入力（PC実打鍵 / 画面キーボード両対応）',
          badge: 'おすすめ'
        },
        {
          id: 'quiz-goal',
          title: '目的 → 操作 4択クイズ',
          desc: 'やりたいこと・場面から適切な機能を選ぶ逆引きトレーニング',
          badge: 'iPhone快適'
        },
        {
          id: 'quiz-key',
          title: 'キー → 意味 4択クイズ',
          desc: 'キーの組み合わせを見て何が起こるかを瞬時に答える',
          badge: '定着確認'
        }
      ].map((m) =>
        el('button', {
          type: 'button',
          class: `practice-mode-card ${this.mode === m.id ? 'is-active' : ''}`,
          onClick: () => {
            this.mode = m.id;
            this.session = null;
            this.render(container);
          }
        }, [
          el('div', { class: 'practice-mode-top' }, [
            el('strong', { text: m.title }),
            el('span', { class: 'match-pill', text: m.badge })
          ]),
          el('p', { text: m.desc })
        ])
      ))
    );

    if (!this.session) {
      container.appendChild(this._renderLauncher());
    } else if (this.session.finished) {
      container.appendChild(this._renderSummary());
    } else if (this.session.type === 'dojo') {
      container.appendChild(this._renderDojoStage());
    } else {
      container.appendChild(this._renderQuizStage());
    }
  }

  _renderLauncher() {
    const scopeSelect = el('select', { class: 'filter-select', 'aria-label': '出題範囲' }, [
      el('option', { value: 'smart', text: 'おまかせ（復習待ち・未学習を優先）' }),
      el('option', { value: 'due', text: `復習が必要な項目のみ (${this.store.getDueReviewIds(this.db.entries).length}件)` }),
      el('option', { value: 'favorite', text: '★ お気に入りのみ' }),
      el('option', { value: 'all', text: '全項目からランダム' }),
      ...this.db.taxonomy.categories.map((c) => el('option', { value: c.id, text: `分野: ${c.label}` }))
    ]);
    scopeSelect.value = this.scope;
    scopeSelect.addEventListener('change', () => {
      this.scope = scopeSelect.value;
    });

    return el('section', { class: 'practice-launcher' }, [
      el('div', { class: 'launcher-row' }, [
        el('label', { class: 'filter-field' }, [
          el('span', { class: 'filter-field-label', text: '出題範囲' }),
          scopeSelect
        ]),
        el('button', {
          type: 'button',
          class: 'btn-primary btn-lg',
          text: this.mode === 'dojo' ? '操作練習をスタート（6問）' : 'クイズをスタート（8問）',
          onClick: () => {
            if (this.mode === 'dojo') this._startDojoSession();
            else this._startQuizSession();
            this.render(this.root);
          }
        })
      ])
    ]);
  }

  _renderDojoStage() {
    const s = this.session;
    const q = s.questions[s.index];
    const cat = this.db.categoryMap.get(q.entry.category_id);

    const stage = el('section', { class: 'practice-stage' });

    // Progress bar
    stage.appendChild(
      el('div', { class: 'stage-top' }, [
        el('span', { class: 'stage-counter', text: `STAGE ${s.index + 1} / ${s.questions.length}` }),
        s.combo >= 2 ? el('span', { class: 'combo-badge', text: `⚡ ${s.combo} COMBO` }) : null,
        el('span', { class: 'meta-chip', text: cat?.label || '' }),
        el('button', {
          type: 'button',
          class: 'btn-ghost btn-sm',
          text: '終了',
          onClick: () => { this.session = null; this.render(this.root); }
        })
      ])
    );

    stage.appendChild(
      el('div', { class: 'dojo-prompt-card' }, [
        el('div', { class: 'dojo-prompt-label', text: 'この操作を入力してください' }),
        el('h2', { class: 'dojo-prompt-title', text: q.entry.title }),
        el('p', { class: 'dojo-prompt-desc', text: q.entry.description }),
        q.entry.examples?.length
          ? el('p', { class: 'dojo-prompt-ex', text: `例: ${q.entry.examples[0]}` })
          : null,
        el('div', { class: `dojo-input-notice ${q.isReserved ? 'is-reserved' : ''}` }, [
          el('span', {
            text: q.isReserved
              ? '※ OS/ブラウザ予約キーのため、下の画面キーボードで修飾キー＋キーをタップして実践してください。'
              : 'PCの実キーボードでそのまま押すか、下の画面キーボードをタップして回答できます。'
          })
        ])
      ])
    );

    // Hint display
    if (q.hintLevel === 1) {
      const modHint = q.targetMods.size > 0
        ? `ヒント1: 修飾キーは「${[...q.targetMods].join(' + ')}」を使います`
        : 'ヒント1: 修飾キーを使わない単独キー操作です';
      stage.appendChild(el('div', { class: 'dojo-hint-box', text: modHint }));
    } else if (q.hintLevel >= 2 || s.answered) {
      stage.appendChild(
        el('div', { class: `dojo-answer-box ${q.isCorrect ? 'is-correct' : ''}` }, [
          el('span', { text: q.isCorrect ? '✓ 正解：' : '答え：' }),
          createShortcutCombo(q.rawInput, 'lg')
        ])
      );
    }

    // Virtual mini keyboard for touch / reserved combos
    if (!s.answered) {
      const vModsBar = el('div', { class: 'dojo-vmods' }, [
        el('span', { class: 'dojo-vmods-lbl', text: '1. 修飾キーを選ぶ（複数可）：' }),
        ...MODIFIER_IDS.map((mod) => {
          const on = q.virtualMods.has(mod);
          return el('button', {
            type: 'button',
            class: `kb-mod-toggle mod-${mod.toLowerCase()} ${on ? 'is-active' : ''}`,
            text: mod,
            onClick: () => {
              if (q.virtualMods.has(mod)) q.virtualMods.delete(mod);
              else q.virtualMods.add(mod);
              this.render(this.root);
            }
          });
        })
      ]);

      const vKeysGrid = el('div', { class: 'dojo-vkeys' },
        q.keyChoices.map((kid) =>
          el('button', {
            type: 'button',
            class: 'dojo-vkey-btn',
            text: keyIdToReadableLabel(kid),
            onClick: () => this._submitDojoAttempt(q.virtualMods, kid)
          })
        )
      );

      stage.appendChild(
        el('div', { class: 'dojo-virtual-pad' }, [
          vModsBar,
          el('div', { class: 'dojo-vkeys-lbl', text: '2. 押すキーをタップして判定：' }),
          vKeysGrid
        ])
      );

      stage.appendChild(
        el('div', { class: 'dojo-footer-actions' }, [
          el('button', {
            type: 'button',
            class: 'btn-secondary btn-sm',
            text: q.hintLevel === 0 ? 'ヒントを見る' : '答えを見る',
            onClick: () => {
              q.hintLevel = Math.min(2, q.hintLevel + 1);
              this.render(this.root);
            }
          }),
          el('button', {
            type: 'button',
            class: 'btn-ghost btn-sm',
            text: 'スキップして次へ',
            onClick: () => {
              this.store.recordPracticeResult(q.entry.id, false, 'practice');
              this._nextQuestion();
            }
          })
        ])
      );
    } else {
      stage.appendChild(
        el('div', { class: 'dojo-footer-actions' }, [
          el('button', {
            type: 'button',
            class: 'btn-secondary',
            text: 'この項目の詳細を見る',
            onClick: () => this.onOpenDetail(q.entry.id)
          }),
          el('button', {
            type: 'button',
            class: 'btn-primary',
            text: s.index + 1 < s.questions.length ? '次の問題へ →' : '結果を見る →',
            onClick: () => this._nextQuestion()
          })
        ])
      );
    }

    return stage;
  }

  _renderQuizStage() {
    const s = this.session;
    const q = s.questions[s.index];
    const isKeyMode = s.type === 'quiz-key';
    const cat = this.db.categoryMap.get(q.entry.category_id);

    const stage = el('section', { class: 'practice-stage' });
    stage.appendChild(
      el('div', { class: 'stage-top' }, [
        el('span', { class: 'stage-counter', text: `STAGE ${s.index + 1} / ${s.questions.length}` }),
        s.combo >= 2 ? el('span', { class: 'combo-badge', text: `⚡ ${s.combo} COMBO` }) : null,
        el('span', { class: 'meta-chip', text: cat?.label || '' }),
        el('button', {
          type: 'button',
          class: 'btn-ghost btn-sm',
          text: '終了',
          onClick: () => { this.session = null; this.render(this.root); }
        })
      ])
    );

    const promptCard = el('div', { class: 'dojo-prompt-card' });
    if (isKeyMode) {
      promptCard.appendChild(el('div', { class: 'dojo-prompt-label', text: 'この操作キーの役割はどれ？' }));
      promptCard.appendChild(
        el('div', { class: 'quiz-key-hero' },
          q.entry.inputs.slice(0, 2).map((inp) => createShortcutCombo(inp, 'lg'))
        )
      );
      promptCard.appendChild(
        el('p', { class: 'dojo-prompt-ex', text: `対象: ${q.entry.environment.products.map((p) => p.label).join(' / ')}` })
      );
    } else {
      promptCard.appendChild(el('div', { class: 'dojo-prompt-label', text: 'この場面・目的に合う操作はどれ？' }));
      promptCard.appendChild(el('h2', { class: 'dojo-prompt-title', text: q.entry.description }));
      if (q.entry.examples?.length) {
        promptCard.appendChild(el('p', { class: 'dojo-prompt-ex', text: `活用例: ${q.entry.examples[0]}` }));
      }
    }
    stage.appendChild(promptCard);

    const choiceGrid = el('div', { class: 'quiz-choices' },
      q.choices.map((ch) => {
        const isAnswer = ch.id === q.entry.id;
        const isPicked = q.chosenId === ch.id;
        let cls = 'quiz-choice-btn';
        if (s.answered) {
          if (isAnswer) cls += ' is-correct';
          else if (isPicked) cls += ' is-wrong';
        }
        return el('button', {
          type: 'button',
          class: cls,
          disabled: s.answered,
          onClick: () => {
            if (s.answered) return;
            q.chosenId = ch.id;
            q.isCorrect = isAnswer;
            s.answered = true;
            if (isAnswer) {
              s.score++;
              s.combo = (s.combo || 0) + 1;
              sound.playSuccess();
            } else {
              s.combo = 0;
              sound.playMiss();
            }
            this.store.recordPracticeResult(q.entry.id, isAnswer, 'quiz');
            this.render(this.root);
          }
        }, [
          el('div', { class: 'quiz-choice-title', text: ch.title }),
          !isKeyMode && s.answered && ch.inputs?.length
            ? el('div', { class: 'quiz-choice-keys' }, [createShortcutCombo(ch.inputs[0], 'sm')])
            : null,
          isKeyMode
            ? el('div', { class: 'quiz-choice-desc', text: ch.description })
            : null
        ]);
      })
    );
    stage.appendChild(choiceGrid);

    if (s.answered) {
      stage.appendChild(
        el('div', { class: `quiz-feedback ${q.isCorrect ? 'is-correct' : 'is-wrong'}` }, [
          el('strong', { text: q.isCorrect ? '✓ 正解！' : `✕ 正解は「${q.entry.title}」` }),
          el('p', { text: q.entry.steps[0] || q.entry.description }),
          el('div', { class: 'dojo-footer-actions' }, [
            el('button', {
              type: 'button',
              class: 'btn-secondary btn-sm',
              text: '詳細手順を読む',
              onClick: () => this.onOpenDetail(q.entry.id)
            }),
            el('button', {
              type: 'button',
              class: 'btn-primary',
              text: s.index + 1 < s.questions.length ? '次の問題へ →' : '結果を見る →',
              onClick: () => this._nextQuestion()
            })
          ])
        ])
      );
    }

    return stage;
  }

  _nextQuestion() {
    if (this.session.index + 1 < this.session.questions.length) {
      this.session.index++;
      this.session.answered = false;
    } else {
      this.session.finished = true;
    }
    this.render(this.root);
  }

  _renderSummary() {
    const s = this.session;
    const pct = s.questions.length ? Math.round((s.score / s.questions.length) * 100) : 0;

    return el('section', { class: 'practice-summary' }, [
      el('div', { class: 'summary-score-ring' }, [
        el('span', { class: 'summary-score-num', text: `${s.score}/${s.questions.length}` }),
        el('span', { class: 'summary-score-pct', text: `${pct}%` })
      ]),
      el('h2', {
        text: pct >= 80 ? '素晴らしい習得ペースです！' : 'いい練習になりました。復習で確実に定着させましょう！'
      }),
      el('div', { class: 'summary-review-list' },
        s.questions.map((q) =>
          el('button', {
            type: 'button',
            class: `summary-review-row ${q.isCorrect ? 'is-ok' : 'is-miss'}`,
            onClick: () => this.onOpenDetail(q.entry.id)
          }, [
            el('span', { text: q.isCorrect ? '✓' : '✕' }),
            el('span', { class: 'summary-review-title', text: q.entry.title }),
            q.entry.inputs?.length ? createShortcutCombo(q.entry.inputs[0], 'sm') : null
          ])
        )
      ),
      el('div', { class: 'dojo-footer-actions' }, [
        el('button', {
          type: 'button',
          class: 'btn-primary',
          text: 'もう1セット挑戦する',
          onClick: () => {
            if (this.mode === 'dojo') this._startDojoSession();
            else this._startQuizSession();
            this.render(this.root);
          }
        }),
        el('button', {
          type: 'button',
          class: 'btn-secondary',
          text: '設定へ戻る',
          onClick: () => { this.session = null; this.render(this.root); }
        })
      ])
    ]);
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
