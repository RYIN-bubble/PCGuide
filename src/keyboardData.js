// 操作可能な視覚的キーボード図鑑（JIS 109 / US 104 配列）と全241項目マッピング
import { parseShortcutString } from './keycaps.js';

export const MODIFIER_IDS = ['Ctrl', 'Shift', 'Alt', 'Win'];

/**
 * 論理キーID（全レイアウト共通）とJIS/US表示ラベル定義
 */
export function getKeyboardLayout(layout = 'jis') {
  const isJis = layout === 'jis';

  const fnRow = [
    { id: 'Esc', label: 'Esc', w: 1.1 },
    { spacer: 0.4 },
    { id: 'F1', label: 'F1' },
    { id: 'F2', label: 'F2' },
    { id: 'F3', label: 'F3' },
    { id: 'F4', label: 'F4' },
    { spacer: 0.3 },
    { id: 'F5', label: 'F5' },
    { id: 'F6', label: 'F6' },
    { id: 'F7', label: 'F7' },
    { id: 'F8', label: 'F8' },
    { spacer: 0.3 },
    { id: 'F9', label: 'F9' },
    { id: 'F10', label: 'F10' },
    { id: 'F11', label: 'F11' },
    { id: 'F12', label: 'F12' },
    { spacer: 0.35 },
    { id: 'PrtSc', label: 'PrtSc', w: 1.15 },
    { id: 'ScrollLock', label: 'ScrLk', w: 1.15 }
  ];

  const numRow = [
    { id: 'Hankaku', label: isJis ? '半/全' : '`', sub: isJis ? '' : '~', w: 1.1 },
    { id: '1', label: '1', sub: '!' },
    { id: '2', label: '2', sub: isJis ? '"' : '@' },
    { id: '3', label: '3', sub: '#' },
    { id: '4', label: '4', sub: '$' },
    { id: '5', label: '5', sub: '%' },
    { id: '6', label: '6', sub: isJis ? '&' : '^' },
    { id: '7', label: '7', sub: isJis ? '\'' : '&' },
    { id: '8', label: '8', sub: isJis ? '(' : '*' },
    { id: '9', label: '9', sub: isJis ? ')' : '(' },
    { id: '0', label: '0', sub: isJis ? '' : ')' },
    { id: 'Minus', label: '-', sub: isJis ? '=' : '_' },
    { id: 'Plus', label: isJis ? '^' : '=', sub: isJis ? '+' : '+' },
    { id: 'Backspace', label: 'Backspace', w: 2.0 }
  ];

  const qwertyRow = [
    { id: 'Tab', label: 'Tab', w: 1.5 },
    { id: 'Q', label: 'Q' },
    { id: 'W', label: 'W' },
    { id: 'E', label: 'E' },
    { id: 'R', label: 'R' },
    { id: 'T', label: 'T' },
    { id: 'Y', label: 'Y' },
    { id: 'U', label: 'U' },
    { id: 'I', label: 'I' },
    { id: 'O', label: 'O' },
    { id: 'P', label: 'P' },
    { id: 'BracketL', label: isJis ? '@' : '[', sub: isJis ? '`' : '{' },
    { id: 'BracketR', label: isJis ? '[' : ']', sub: isJis ? '{' : '}' },
    { id: 'Backslash', label: isJis ? ']' : '\\', w: 1.6 }
  ];

  const homeRow = [
    { id: 'CapsLock', label: 'Caps', w: 1.75 },
    { id: 'A', label: 'A' },
    { id: 'S', label: 'S' },
    { id: 'D', label: 'D' },
    { id: 'F', label: 'F' },
    { id: 'G', label: 'G' },
    { id: 'H', label: 'H' },
    { id: 'J', label: 'J' },
    { id: 'K', label: 'K' },
    { id: 'L', label: 'L' },
    { id: 'Semicolon', label: ';', sub: isJis ? '+' : ':' },
    { id: 'Quote', label: isJis ? ':' : '\'', sub: isJis ? '*' : '"' },
    { id: 'Enter', label: 'Enter', w: 2.35 }
  ];

  const bottomRow = [
    { id: 'Shift', label: 'Shift', w: 2.25, isModifier: true },
    { id: 'Z', label: 'Z' },
    { id: 'X', label: 'X' },
    { id: 'C', label: 'C' },
    { id: 'V', label: 'V' },
    { id: 'B', label: 'B' },
    { id: 'N', label: 'N' },
    { id: 'M', label: 'M' },
    { id: 'Comma', label: ',', sub: '<' },
    { id: 'Period', label: '.', sub: '>' },
    { id: 'Slash', label: '/', sub: '?' },
    { id: 'ShiftR', aliasOf: 'Shift', label: 'Shift', w: 2.85, isModifier: true }
  ];

  const modRow = isJis
    ? [
        { id: 'Ctrl', label: 'Ctrl', w: 1.35, isModifier: true },
        { id: 'Fn', label: 'Fn', w: 1.1 },
        { id: 'Win', label: 'Win', w: 1.25, isModifier: true },
        { id: 'Alt', label: 'Alt', w: 1.25, isModifier: true },
        { id: 'Space', label: 'Space（変換）', w: 4.5 },
        { id: 'AltR', aliasOf: 'Alt', label: 'Alt', w: 1.25, isModifier: true },
        { id: 'Menu', label: 'Menu', w: 1.2 },
        { id: 'CtrlR', aliasOf: 'Ctrl', label: 'Ctrl', w: 1.35, isModifier: true },
        { id: 'NumLock', label: 'NumLk', w: 1.25 }
      ]
    : [
        { id: 'Ctrl', label: 'Ctrl', w: 1.4, isModifier: true },
        { id: 'Fn', label: 'Fn', w: 1.1 },
        { id: 'Win', label: 'Win', w: 1.25, isModifier: true },
        { id: 'Alt', label: 'Alt', w: 1.25, isModifier: true },
        { id: 'Space', label: 'Space', w: 5.2 },
        { id: 'AltR', aliasOf: 'Alt', label: 'Alt', w: 1.25, isModifier: true },
        { id: 'Menu', label: 'Menu', w: 1.2 },
        { id: 'CtrlR', aliasOf: 'Ctrl', label: 'Ctrl', w: 1.35, isModifier: true },
        { id: 'NumLock', label: 'NumLk', w: 1.2 }
      ];

  const navCluster = [
    [
      { id: 'Home', label: 'Home' },
      { id: 'PageUp', label: 'PgUp' }
    ],
    [
      { id: 'Delete', label: 'Del' },
      { id: 'End', label: 'End' },
      { id: 'PageDown', label: 'PgDn' }
    ],
    [
      { spacer: 1 },
      { id: 'ArrowUp', label: '↑' },
      { spacer: 1 }
    ],
    [
      { id: 'ArrowLeft', label: '←' },
      { id: 'ArrowDown', label: '↓' },
      { id: 'ArrowRight', label: '→' }
    ]
  ];

  const pointerKeys = [
    { id: 'Click', label: 'クリック' },
    { id: 'MiddleClick', label: '中クリック' }
  ];

  return {
    layout,
    fnRow,
    mainRows: [numRow, qwertyRow, homeRow, bottomRow, modRow],
    navCluster,
    pointerKeys
  };
}

/**
 * データJSON内の入力トークン文字列を論理キーIDへ正規化
 */
export function tokenToKeyId(token) {
  if (!token) return null;
  const raw = token.trim();
  const norm = raw.normalize('NFKC').toLowerCase();
  const map = {
    'win': 'Win',
    'windowsキー': 'Win',
    'windows': 'Win',
    'ctrl': 'Ctrl',
    'control': 'Ctrl',
    'shift': 'Shift',
    'alt': 'Alt',
    'fn': 'Fn',
    'tab': 'Tab',
    'enter': 'Enter',
    'esc': 'Esc',
    'escape': 'Esc',
    'space': 'Space',
    'backspace': 'Backspace',
    'delete': 'Delete',
    'del': 'Delete',
    'prtsc': 'PrtSc',
    'print screen': 'PrtSc',
    'home': 'Home',
    'end': 'End',
    'page up': 'PageUp',
    'page down': 'PageDown',
    'caps lock': 'CapsLock',
    'num lock': 'NumLock',
    'scroll lock': 'ScrollLock',
    '半角/全角': 'Hankaku',
    'バッククォート': 'Hankaku',
    '`': 'Hankaku',
    'プラス': 'Plus',
    '+': 'Plus',
    'マイナス': 'Minus',
    '-': 'Minus',
    '.': 'Period',
    ',': 'Comma',
    '/': 'Slash',
    '←': 'ArrowLeft',
    '→': 'ArrowRight',
    '↑': 'ArrowUp',
    '↓': 'ArrowDown',
    'クリック': 'Click',
    '中クリック': 'MiddleClick'
  };
  if (map[norm]) return map[norm];
  if (/^f([1-9]|1[0-2])$/i.test(norm)) return norm.toUpperCase();
  if (/^[a-z0-9]$/i.test(norm)) return norm.toUpperCase();
  return null;
}

/**
 * 単体キー解説項目（inputsが空でも特定キーを解説している項目）の対応表
 * 将来追加される項目もタイトル・キーワードから自動補完する。
 */
const EXPLICIT_SINGLE_KEY_ENTRIES = {
  'win-key': ['Win'],
  'ctrl-key': ['Ctrl'],
  'shift-key': ['Shift'],
  'alt-key': ['Alt'],
  'enter-key': ['Enter'],
  'esc-key': ['Esc'],
  'tab-key': ['Tab'],
  'space-key': ['Space'],
  'backspace-key': ['Backspace', 'Delete'],
  'arrows-key': ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
  'text-home-end': ['Home', 'End'],
  'page-keys': ['PageUp', 'PageDown'],
  'caps-key': ['CapsLock'],
  'num-key': ['NumLock'],
  'fn-key': ['Fn'],
  'function-keys': ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'],
  'menu-key': ['Menu'],
  'scroll-lock': ['ScrollLock'],
  'ime-toggle': ['Hankaku']
};

/**
 * 項目配列からキーボード図鑑用の索引を構築する。
 * - combos: [{ entryId, rawInput, modifiers: Set, mainKey, allKeys: Set, isMultiStroke }]
 * - byKey: Map<keyId, Set<entryId>>
 * - singleKeyDocs: Map<keyId, Set<entryId>>
 */
export function buildKeyboardIndex(entries) {
  const combos = [];
  const byKey = new Map();
  const singleKeyDocs = new Map();

  const addToMap = (map, keyId, entryId) => {
    if (!keyId) return;
    if (!map.has(keyId)) map.set(keyId, new Set());
    map.get(keyId).add(entryId);
  };

  for (const entry of entries) {
    // 1. 単体キー解説マッピング
    const explicitKeys = EXPLICIT_SINGLE_KEY_ENTRIES[entry.id];
    if (explicitKeys) {
      for (const kid of explicitKeys) {
        addToMap(singleKeyDocs, kid, entry.id);
        addToMap(byKey, kid, entry.id);
      }
    }

    // 2. inputs からのショートカット解析
    for (const rawInput of entry.inputs || []) {
      const strokes = parseShortcutString(rawInput);
      if (!strokes.length) continue;
      // 代表ストローク（第1ストローク）から修飾キーとメインキーを抽出
      const firstStroke = strokes[0];
      const modifiers = new Set();
      let mainKey = null;
      const allKeys = new Set();

      for (const stroke of strokes) {
        for (const token of stroke) {
          const kid = tokenToKeyId(token);
          if (!kid) continue;
          allKeys.add(kid);
          addToMap(byKey, kid, entry.id);
        }
      }

      for (const token of firstStroke) {
        const kid = tokenToKeyId(token);
        if (!kid) continue;
        if (MODIFIER_IDS.includes(kid) && firstStroke.length > 1) {
          modifiers.add(kid);
        } else {
          mainKey = kid;
        }
      }
      if (!mainKey && firstStroke.length === 1) {
        mainKey = tokenToKeyId(firstStroke[0]);
      }

      if (mainKey) {
        combos.push({
          entryId: entry.id,
          rawInput,
          modifiers,
          mainKey,
          allKeys,
          isMultiStroke: strokes.length > 1,
          strokes: strokes.map((st) => st.map(tokenToKeyId).filter(Boolean))
        });
      }
    }
  }

  return { combos, byKey, singleKeyDocs };
}

/**
 * 選択中の修飾キー群に一致するキーごとの項目IDマップを返す。
 * activeMods が空なら、全キー（単体解説＋単独キー入力＋全関連ショートカット）の総件数マップを返す。
 */
export function queryKeyboardByModifiers(kbIndex, activeMods) {
  const mods = [...activeMods].sort();
  const result = new Map(); // keyId -> Set<entryId>

  const add = (kid, eid) => {
    if (!result.has(kid)) result.set(kid, new Set());
    result.get(kid).add(eid);
  };

  if (mods.length === 0) {
    for (const [kid, set] of kbIndex.byKey.entries()) {
      for (const eid of set) add(kid, eid);
    }
    return result;
  }

  for (const combo of kbIndex.combos) {
    const comboMods = [...combo.modifiers].sort();
    // 完全一致、または選択修飾キーをすべて含んでいるか（完全一致を優先するため別途区別可能）
    if (
      comboMods.length === mods.length &&
      comboMods.every((m, idx) => m === mods[idx])
    ) {
      add(combo.mainKey, combo.entryId);
    }
  }
  return result;
}

/**
 * ブラウザの KeyboardEvent を論理キーIDへ変換
 */
export function keyboardEventToKeyId(ev) {
  const code = ev.code || '';
  const key = ev.key || '';

  if (code.startsWith('Key') && code.length === 4) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  if (/^F([1-9]|1[0-2])$/.test(code)) return code;

  const codeMap = {
    ControlLeft: 'Ctrl', ControlRight: 'Ctrl',
    ShiftLeft: 'Shift', ShiftRight: 'Shift',
    AltLeft: 'Alt', AltRight: 'Alt',
    MetaLeft: 'Win', MetaRight: 'Win',
    Escape: 'Esc', Tab: 'Tab', Enter: 'Enter', NumpadEnter: 'Enter',
    Space: 'Space', Backspace: 'Backspace', Delete: 'Delete',
    ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown',
    Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
    CapsLock: 'CapsLock', NumLock: 'NumLock', ScrollLock: 'ScrollLock',
    PrintScreen: 'PrtSc', ContextMenu: 'Menu',
    Backquote: 'Hankaku', Minus: 'Minus', Equal: 'Plus',
    Period: 'Period', Comma: 'Comma', Slash: 'Slash',
    BracketLeft: 'BracketL', BracketRight: 'BracketR', Backslash: 'Backslash',
    Semicolon: 'Semicolon', Quote: 'Quote'
  };
  if (codeMap[code]) return codeMap[code];

  const keyLower = key.toLowerCase();
  if (keyLower === 'zenkaku' || keyLower === 'hankaku' || keyLower === 'kanjimode' || keyLower === 'process') {
    return 'Hankaku';
  }
  if (key === '+' || key === '=') return 'Plus';
  if (key === '-') return 'Minus';
  if (key === '.') return 'Period';
  return tokenToKeyId(key);
}

/**
 * OSやブラウザが強制的に横取りするため、PC実打鍵ではなく画面キーボードでの実践を推奨する組み合わせか判定
 */
export function isBrowserReservedCombo(modifiers, mainKey) {
  const hasWin = modifiers.has('Win') || mainKey === 'Win';
  if (hasWin) return true;
  if (mainKey === 'Click' || mainKey === 'MiddleClick' || mainKey === 'PrtSc' || mainKey === 'Fn') return true;
  const hasCtrl = modifiers.has('Ctrl');
  const hasShift = modifiers.has('Shift');
  const hasAlt = modifiers.has('Alt');

  if (hasCtrl && hasAlt && mainKey === 'Delete') return true;
  if (hasCtrl && hasShift && mainKey === 'Esc') return true;
  if (hasAlt && (mainKey === 'Tab' || mainKey === 'F4')) return true;
  if (hasCtrl && !hasAlt && ['W', 'T', 'N', 'Tab'].includes(mainKey)) return true;
  if (mainKey === 'F11' || mainKey === 'Hankaku') return true;
  return false;
}

export function keyIdToReadableLabel(keyId) {
  const map = {
    Hankaku: '半角/全角',
    Plus: '+',
    Minus: '-',
    Period: '.',
    Comma: ',',
    Slash: '/',
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    PageUp: 'Page Up',
    PageDown: 'Page Down',
    CapsLock: 'Caps Lock',
    NumLock: 'Num Lock',
    ScrollLock: 'Scroll Lock',
    PrtSc: 'PrtSc',
    Click: 'クリック',
    MiddleClick: '中クリック',
    Menu: 'Menu'
  };
  return map[keyId] || keyId;
}
