// 学習進捗・お気に入り・発見・メモ・SRS復習・端末間同期ストア

const STORAGE_KEY = 'pcguide_state_v1';
const SYNC_PREFIX = 'PCG1.';

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createDefaultState() {
  return {
    version: 1,
    updatedAt: Date.now(),
    prefs: {
      theme: 'auto', // 'auto' | 'light' | 'dark'
      visualStyle: 'soft', // 'soft' | 'atlas'
      keyboardLayout: 'jis', // 'jis' | 'us'
      compactList: false,
      soundEnabled: true
    },
    stats: {
      streakDays: 0,
      lastActiveDate: null,
      totalQuizAnswered: 0,
      totalQuizCorrect: 0,
      totalPracticeCleared: 0,
      discoveredCount: 0
    },
    recentIds: [],
    items: {
      // [entryId]: {
      //   status: 'unseen' | 'learning' | 'mastered',
      //   favorite: boolean,
      //   discovered: boolean,
      //   note: string,
      //   correct: number,
      //   wrong: number,
      //   nextReview: 'YYYY-MM-DD' | null,
      //   updatedAt: number
      // }
    }
  };
}

function getStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof localStorage !== 'undefined') return localStorage;
  return null;
}

const STATUS_RANK = { unseen: 0, learning: 1, mastered: 2 };

export class LearningStore {
  constructor(storage = null) {
    this.storage = getStorage(storage);
    this.state = this._load();
    this.listeners = new Set();
  }

  _load() {
    const base = createDefaultState();
    if (!this.storage) return base;
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      return {
        ...base,
        ...parsed,
        prefs: { ...base.prefs, ...(parsed.prefs || {}) },
        stats: { ...base.stats, ...(parsed.stats || {}) },
        recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds.slice(0, 30) : [],
        items: parsed.items && typeof parsed.items === 'object' ? parsed.items : {}
      };
    } catch {
      return base;
    }
  }

  _save() {
    this.state.updatedAt = Date.now();
    if (this.storage) {
      try {
        this.storage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch {
        // 容量不足等でもアプリ動作を止めない
      }
    }
    for (const fn of this.listeners) {
      try { fn(this.state); } catch { /* ignore */ }
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _touchActivity() {
    const today = todayStr();
    const last = this.state.stats.lastActiveDate;
    if (last === today) return;
    if (last && addDays(last, 1) === today) {
      this.state.stats.streakDays = (this.state.stats.streakDays || 0) + 1;
    } else {
      this.state.stats.streakDays = 1;
    }
    this.state.stats.lastActiveDate = today;
  }

  getItem(id) {
    const it = this.state.items[id];
    return {
      status: it?.status || 'unseen',
      favorite: Boolean(it?.favorite),
      discovered: Boolean(it?.discovered),
      note: it?.note || '',
      correct: it?.correct || 0,
      wrong: it?.wrong || 0,
      nextReview: it?.nextReview || null,
      updatedAt: it?.updatedAt || 0
    };
  }

  _updateItem(id, patch) {
    const cur = this.getItem(id);
    const next = { ...cur, ...patch, updatedAt: Date.now() };
    // 完全に初期値なら削除してコンパクト維持
    if (
      next.status === 'unseen' &&
      !next.favorite &&
      !next.discovered &&
      !next.note &&
      next.correct === 0 &&
      next.wrong === 0 &&
      !next.nextReview
    ) {
      delete this.state.items[id];
    } else {
      this.state.items[id] = next;
    }
    this._touchActivity();
    this._save();
  }

  setStatus(id, status) {
    if (!['unseen', 'learning', 'mastered'].includes(status)) return;
    const patch = { status };
    if (status === 'learning') {
      patch.nextReview = addDays(todayStr(), 1);
    } else if (status === 'mastered') {
      patch.nextReview = addDays(todayStr(), 14);
    }
    this._updateItem(id, patch);
  }

  toggleFavorite(id) {
    const cur = this.getItem(id);
    this._updateItem(id, { favorite: !cur.favorite });
    return !cur.favorite;
  }

  markDiscovered(id, alsoLearning = false) {
    const cur = this.getItem(id);
    const isNew = !cur.discovered;
    const patch = { discovered: true };
    if (alsoLearning && cur.status === 'unseen') {
      patch.status = 'learning';
      patch.nextReview = addDays(todayStr(), 1);
    }
    if (isNew) {
      this.state.stats.discoveredCount = (this.state.stats.discoveredCount || 0) + 1;
    }
    this._updateItem(id, patch);
  }

  setNote(id, note) {
    this._updateItem(id, { note: String(note || '').slice(0, 500) });
  }

  recordVisit(id) {
    const list = this.state.recentIds.filter((x) => x !== id);
    list.unshift(id);
    this.state.recentIds = list.slice(0, 24);
    this._save();
  }

  recordPracticeResult(id, isCorrect, mode = 'quiz') {
    const cur = this.getItem(id);
    const today = todayStr();
    const correct = cur.correct + (isCorrect ? 1 : 0);
    const wrong = cur.wrong + (isCorrect ? 0 : 1);

    let status = cur.status;
    let nextReview = cur.nextReview;

    if (isCorrect) {
      if (mode === 'practice') {
        this.state.stats.totalPracticeCleared = (this.state.stats.totalPracticeCleared || 0) + 1;
      }
      this.state.stats.totalQuizAnswered = (this.state.stats.totalQuizAnswered || 0) + 1;
      this.state.stats.totalQuizCorrect = (this.state.stats.totalQuizCorrect || 0) + 1;

      if (correct >= 2 && correct > wrong) {
        status = 'mastered';
        nextReview = addDays(today, Math.min(30, correct * 5));
      } else if (status === 'unseen') {
        status = 'learning';
        nextReview = addDays(today, 2);
      } else {
        nextReview = addDays(today, 4);
      }
    } else {
      this.state.stats.totalQuizAnswered = (this.state.stats.totalQuizAnswered || 0) + 1;
      if (status !== 'mastered') status = 'learning';
      else status = 'learning'; // 間違えたら再復習へ戻す
      nextReview = today;
    }

    this._updateItem(id, { status, correct, wrong, nextReview });
  }

  setPref(key, value) {
    this.state.prefs[key] = value;
    this._save();
  }

  getSummary(entries) {
    const total = entries.length;
    let mastered = 0;
    let learning = 0;
    let favorites = 0;
    let discovered = 0;
    let dueReview = 0;
    const today = todayStr();

    for (const e of entries) {
      const it = this.state.items[e.id];
      if (!it) continue;
      if (it.status === 'mastered') mastered++;
      else if (it.status === 'learning') learning++;
      if (it.favorite) favorites++;
      if (it.discovered) discovered++;
      if (it.nextReview && it.nextReview <= today && it.status !== 'unseen') dueReview++;
    }

    return {
      total,
      mastered,
      learning,
      unseen: total - mastered - learning,
      favorites,
      discovered,
      dueReview,
      percent: total ? Math.round((mastered / total) * 100) : 0
    };
  }

  getDueReviewIds(entries) {
    const today = todayStr();
    return entries
      .filter((e) => {
        const it = this.state.items[e.id];
        return it && ((it.nextReview && it.nextReview <= today) || it.wrong > it.correct);
      })
      .map((e) => e.id);
  }

  // ===== 端末間同期（PC ↔ iPhone、サーバー不要） =====

  /**
   * 項目インデックス圧縮による超コンパクト同期コード（QRコード・URL共有向け）
   * 形式: PCG1.<base64url(JSON)>
   * メモを含めない compact モード（QR向け）とメモ込みモードを選択可能
   */
  exportSyncCode(entries, { includeNotes = true } = {}) {
    const idToIdx = new Map(entries.map((e, i) => [e.id, i]));
    const m = []; // mastered indices
    const l = []; // learning indices
    const f = []; // favorite indices
    const d = []; // discovered indices
    const n = {}; // notes (index -> string)
    const extra = {}; // 未知ID（将来の差分保護用）

    for (const [id, it] of Object.entries(this.state.items)) {
      const idx = idToIdx.get(id);
      if (idx === undefined) {
        extra[id] = { s: it.status, f: it.favorite ? 1 : 0, d: it.discovered ? 1 : 0 };
        continue;
      }
      if (it.status === 'mastered') m.push(idx);
      else if (it.status === 'learning') l.push(idx);
      if (it.favorite) f.push(idx);
      if (it.discovered) d.push(idx);
      if (includeNotes && it.note) n[idx] = it.note;
    }

    const payload = { v: 1, m, l, f, d };
    if (includeNotes && Object.keys(n).length > 0) payload.n = n;
    if (Object.keys(extra).length > 0) payload.x = extra;

    const jsonStr = JSON.stringify(payload);
    return SYNC_PREFIX + toBase64Url(jsonStr);
  }

  /**
   * 同期コードまたはJSON文字列を読み込み、現在の状態とマージまたは置換する
   */
  importSyncData(rawInput, entries, { mode = 'merge' } = {}) {
    const trimmed = String(rawInput || '').trim();
    if (!trimmed) throw new Error('同期データが空です。');

    let incomingItems = {};

    if (trimmed.startsWith(SYNC_PREFIX)) {
      const b64 = trimmed.slice(SYNC_PREFIX.length);
      const jsonStr = fromBase64Url(b64);
      const payload = JSON.parse(jsonStr);
      if (!payload || payload.v !== 1) throw new Error('未対応の同期コード形式です。');

      const ensure = (id) => {
        if (!incomingItems[id]) {
          incomingItems[id] = {
            status: 'unseen',
            favorite: false,
            discovered: false,
            note: '',
            correct: 0,
            wrong: 0,
            nextReview: null,
            updatedAt: Date.now()
          };
        }
        return incomingItems[id];
      };

      const applyIdxList = (list, fn) => {
        if (!Array.isArray(list)) return;
        for (const idx of list) {
          const entry = entries[idx];
          if (entry) fn(ensure(entry.id));
        }
      };

      applyIdxList(payload.m, (it) => { it.status = 'mastered'; });
      applyIdxList(payload.l, (it) => { if (it.status !== 'mastered') it.status = 'learning'; });
      applyIdxList(payload.f, (it) => { it.favorite = true; });
      applyIdxList(payload.d, (it) => { it.discovered = true; });

      if (payload.n && typeof payload.n === 'object') {
        for (const [idxStr, note] of Object.entries(payload.n)) {
          const entry = entries[Number(idxStr)];
          if (entry && typeof note === 'string') ensure(entry.id).note = note.slice(0, 500);
        }
      }
      if (payload.x && typeof payload.x === 'object') {
        for (const [id, x] of Object.entries(payload.x)) {
          const it = ensure(id);
          if (['unseen', 'learning', 'mastered'].includes(x.s)) it.status = x.s;
          if (x.f) it.favorite = true;
          if (x.d) it.discovered = true;
        }
      }
    } else {
      // フルJSONバックアップ形式
      const parsed = JSON.parse(trimmed);
      if (!parsed || typeof parsed !== 'object' || !parsed.items) {
        throw new Error('有効なPCGuideバックアップJSONではありません。');
      }
      incomingItems = parsed.items;
    }

    let appliedCount = 0;
    if (mode === 'replace') {
      this.state.items = {};
    }

    for (const [id, inc] of Object.entries(incomingItems)) {
      if (!inc || typeof inc !== 'object') continue;
      if (mode === 'replace') {
        this.state.items[id] = {
          status: ['unseen', 'learning', 'mastered'].includes(inc.status) ? inc.status : 'unseen',
          favorite: Boolean(inc.favorite),
          discovered: Boolean(inc.discovered),
          note: typeof inc.note === 'string' ? inc.note.slice(0, 500) : '',
          correct: Number(inc.correct) || 0,
          wrong: Number(inc.wrong) || 0,
          nextReview: inc.nextReview || null,
          updatedAt: Date.now()
        };
        appliedCount++;
      } else {
        // スマートマージ: 進んだ習得状態・お気に入り・発見を統合
        const cur = this.getItem(id);
        const mergedStatus =
          (STATUS_RANK[inc.status] || 0) >= (STATUS_RANK[cur.status] || 0)
            ? (inc.status || cur.status)
            : cur.status;
        const mergedNote = cur.note && inc.note && cur.note !== inc.note
          ? `${cur.note}\n${inc.note}`.slice(0, 500)
          : (cur.note || inc.note || '');
        this.state.items[id] = {
          status: mergedStatus,
          favorite: cur.favorite || Boolean(inc.favorite),
          discovered: cur.discovered || Boolean(inc.discovered),
          note: mergedNote,
          correct: Math.max(cur.correct, Number(inc.correct) || 0),
          wrong: Math.max(cur.wrong, Number(inc.wrong) || 0),
          nextReview: cur.nextReview || inc.nextReview || null,
          updatedAt: Date.now()
        };
        appliedCount++;
      }
    }

    this._touchActivity();
    this._save();
    return { appliedCount, mode };
  }

  exportJsonBackup() {
    return JSON.stringify(
      {
        app: 'PCGuide',
        exportedAt: new Date().toISOString(),
        version: this.state.version,
        stats: this.state.stats,
        prefs: this.state.prefs,
        items: this.state.items
      },
      null,
      2
    );
  }

  resetAll() {
    this.state = createDefaultState();
    this._save();
  }
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url) {
  let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  let bytes;
  if (typeof atob === 'function') {
    const bin = atob(b64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } else {
    bytes = new Uint8Array(Buffer.from(b64, 'base64'));
  }
  return new TextDecoder().decode(bytes);
}
