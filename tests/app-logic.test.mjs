// PCGuide コアロジック自動検証テスト（依存ゼロ）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createDatabaseModel, searchEntries, normalizeText } from '../src/dataLoader.js';
import { parseShortcutString, dedupeInputsForDisplay } from '../src/keycaps.js';
import { queryKeyboardByModifiers, tokenToKeyId } from '../src/keyboardData.js';
import { LearningStore } from '../src/store.js';
import { generateQrMatrix } from '../src/qr.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

const manifest = readJson('data/manifest.json');
const entries = readJson('data/' + manifest.files.entries);
const sources = readJson('data/' + manifest.files.sources);
const taxonomy = readJson('data/' + manifest.files.taxonomy);
const discovery = readJson('data/' + manifest.files.discovery);

const db = createDatabaseModel({ manifest, entries, sources, taxonomy, discovery });

// 1. データ件数・索引チェック
assert.equal(db.entries.length, 241);
assert.equal(db.taxonomy.categories.length, 16);
assert.equal(db.sources.length, 122);
assert.equal(db.discovery.collections.length, 7);
assert.equal(db.discovery.comparisons.length, 4);
assert(db.goals.length === 7, 'goals should be 7');
assert(db.reverseRelatedMap.get('copy').length > 0, 'reverse links should be built');

// 2. verify.mjs 相当の全24代表クエリ + 全角入力テスト
const searchCases = [
  ['Ctrl + Shift + T', 'web-reopen'],
  ['Ｃｔｒｌ ＋ Ｓｈｉｆｔ ＋ Ｔ', 'web-reopen'],
  ['Alt+Tab', 'window-switch'],
  ['ごみ箱', 'file-delete'],
  ['タブ復元', 'web-reopen'],
  ['あ,A', 'ime-toggle'],
  ['半角英数', 'ime-script'],
  ['カタカナ', 'ime-script'],
  ['画面録画', 'snip-video'],
  ['ウィンドウ枠の固定', 'excel-freeze'],
  ['ＸＬＯＯＫＵＰ', 'excel-xlookup'],
  ['F5', 'excel-goto'],
  ['スライドマスター', 'ppt-master'],
  ['予約送信', 'outlook-schedule'],
  ['正規表現', 'pt-rename'],
  ['チェックサム', 'ps-hash'],
  ['git diff', 'git-diff'],
  ['画面の文字', 'pt-text'],
  ['Frame Selected', 'bl-frame'],
  ['Flythrough', 'unity-fly'],
  ['リマックス', 'obs-remux'],
  ['画面整理', 'desktop-new'],
  ['版', 'outlook-rules'],
  ['Word', 'word-nav'],
  ['ブラウザとのキー競合', 'excel-web-shortcut']
];

for (const [q, expectedId] of searchCases) {
  const hits = searchEntries(db, q);
  assert(
    hits.some((h) => h.entry.id === expectedId),
    `検索クエリ "${q}" で "${expectedId}" がヒットしませんでした`
  );
}

// 複合フィルタテスト
const excelOnly = searchEntries(db, '', { category: 'excel', level: '1' });
assert(excelOnly.length > 0 && excelOnly.every((r) => r.entry.category_id === 'excel' && r.entry.level === 1));

// 3. ショートカットパーサー・キーボード図鑑マッピングテスト
assert.deepEqual(parseShortcutString('Ctrl+K Ctrl+S'), [['Ctrl', 'K'], ['Ctrl', 'S']]);
assert.deepEqual(parseShortcutString('Ctrl+Page Down'), [['Ctrl', 'Page Down']]);
assert.deepEqual(parseShortcutString('Win+Shift+←'), [['Win', 'Shift', '←']]);
assert.deepEqual(dedupeInputsForDisplay(['Win', 'Windowsキー']), ['Win']);

// すべての inputs トークンが未知にならないか検証
const unmapped = [];
for (const entry of db.entries) {
  for (const inp of entry.inputs || []) {
    for (const stroke of parseShortcutString(inp)) {
      for (const tok of stroke) {
        if (!tokenToKeyId(tok)) unmapped.push({ id: entry.id, inp, tok });
      }
    }
  }
}
assert.deepEqual(unmapped, [], `未マップのキートークンがあります: ${JSON.stringify(unmapped)}`);

const winCombos = queryKeyboardByModifiers(db.keyboardIndex, new Set(['Win']));
assert(winCombos.has('V') && winCombos.get('V').has('clipboard-history'), 'Win+V should map to clipboard-history');
assert(winCombos.has('I'), 'Win+I should be lit');
assert(db.keyboardIndex.singleKeyDocs.get('ScrollLock')?.has('scroll-lock'), 'ScrollLock single key doc');

// 4. 学習ストアとPC↔iPhone端末間同期（スマートマージ）テスト
const makeMemStorage = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v))
  };
};

const pcStore = new LearningStore(makeMemStorage());
pcStore.setStatus('clipboard-history', 'mastered');
pcStore.toggleFavorite('pt-text');
pcStore.markDiscovered('snap-layout', true);
pcStore.setNote('clipboard-history', '仕事で毎日使う');
pcStore.recordPracticeResult('web-reopen', true, 'practice');

const syncCode = pcStore.exportSyncCode(db.entries, { includeNotes: true });
assert(syncCode.startsWith('PCG1.'), 'sync code prefix');

const iphoneStore = new LearningStore(makeMemStorage());
iphoneStore.setStatus('pt-text', 'mastered');
iphoneStore.setStatus('clipboard-history', 'learning');
iphoneStore.toggleFavorite('win-key');

const merged = iphoneStore.importSyncData(syncCode, db.entries, { mode: 'merge' });
assert(merged.appliedCount >= 4);
// より進んだ習得状態（mastered > learning）が保たれること
assert.equal(iphoneStore.getItem('clipboard-history').status, 'mastered');
assert.equal(iphoneStore.getItem('clipboard-history').note, '仕事で毎日使う');
// iPhone側の既存進捗も消えないこと
assert.equal(iphoneStore.getItem('pt-text').status, 'mastered');
assert.equal(iphoneStore.getItem('pt-text').favorite, true);
assert.equal(iphoneStore.getItem('win-key').favorite, true);
assert.equal(iphoneStore.getItem('snap-layout').discovered, true);

// JSONバックアップ往復テスト
const jsonBackup = iphoneStore.exportJsonBackup();
const freshStore = new LearningStore(makeMemStorage());
freshStore.importSyncData(jsonBackup, db.entries, { mode: 'replace' });
assert.equal(freshStore.getItem('clipboard-history').status, 'mastered');
assert.equal(freshStore.getItem('clipboard-history').note, '仕事で毎日使う');

// 5. オフラインQRコード生成テスト
const compactCode = pcStore.exportSyncCode(db.entries, { includeNotes: false });
const qr = generateQrMatrix(`https://example.github.io/PCGuide/#sync=${compactCode}`);
assert(qr && qr.size >= 21 && qr.modules.length === qr.size, 'QR matrix generation failed');
assert.equal(qr.modules[0][0], 1, 'QR finder pattern top-left');
assert.equal(qr.modules[0][qr.size - 1], 1, 'QR finder pattern top-right');
assert.equal(qr.modules[qr.size - 1][0], 1, 'QR finder pattern bottom-left');

console.log(JSON.stringify({
  result: 'PASS',
  entries: db.entries.length,
  search_cases: searchCases.length,
  keyboard_combos: db.keyboardIndex.combos.length,
  win_lit_keys: winCombos.size,
  sync_code_len: syncCode.length,
  qr_version: qr.version,
  qr_size: qr.size
}, null, 2));
