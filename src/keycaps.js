// 安全なDOM生成と立体キーキャップ・メニュー階層描画ユーティリティ
// 契約: データJSON由来のテキストは必ず textContent 経由で描画し、innerHTML へ流し込まない。

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class' || k === 'className') {
      node.className = v;
    } else if (k === 'text') {
      node.textContent = String(v);
    } else if (k === 'dataset' && typeof v === 'object') {
      for (const [dk, dv] of Object.entries(v)) {
        if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
      }
    } else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v === true) {
      node.setAttribute(k, '');
    } else {
      node.setAttribute(k, String(v));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

export function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

const MULTI_WORD_KEYS = [
  'Page Down',
  'Page Up',
  'Caps Lock',
  'Num Lock',
  'Scroll Lock',
  'Print Screen',
  'Windowsキー'
];

/**
 * ショートカット表記（例: "Ctrl+Shift+T", "Ctrl+K Ctrl+S", "Ctrl+Page Down"）を
 * ストローク配列 [[token, ...], ...] へ安全に分解する。
 */
export function parseShortcutString(raw) {
  if (!raw || typeof raw !== 'string') return [];
  let masked = raw.trim();
  const placeholders = [];
  for (const phrase of MULTI_WORD_KEYS) {
    const idx = placeholders.length;
    if (masked.includes(phrase)) {
      placeholders.push(phrase);
      masked = masked.split(phrase).join(`__KEY${idx}__`);
    }
  }
  const strokes = masked.split(/\s+/).filter(Boolean);
  return strokes.map((stroke) => {
    const parts = stroke.split('+').map((part) => {
      let restored = part.trim();
      placeholders.forEach((phrase, i) => {
        restored = restored.replace(`__KEY${i}__`, phrase);
      });
      return restored;
    }).filter(Boolean);
    return parts;
  });
}

export function getKeyModifierClass(token) {
  const norm = token.normalize('NFKC').toLowerCase();
  if (norm === 'win' || norm === 'windowsキー' || norm === 'windows') return 'kbd-mod-win';
  if (norm === 'ctrl' || norm === 'control') return 'kbd-mod-ctrl';
  if (norm === 'shift') return 'kbd-mod-shift';
  if (norm === 'alt') return 'kbd-mod-alt';
  if (norm === 'fn') return 'kbd-mod-fn';
  if (norm.includes('クリック')) return 'kbd-pointer';
  return '';
}

export function formatKeyDisplayLabel(token) {
  switch (token) {
    case 'Windowsキー': return 'Win';
    case 'プラス': return '+';
    case 'マイナス': return '-';
    case 'バッククォート': return '`';
    case 'Page Up': return 'PgUp';
    case 'Page Down': return 'PgDn';
    default: return token;
  }
}

/**
 * 視覚的に同一ラベルになる入力エイリアス（例: "Win" と "Windowsキー"）の表示重複を除去する。
 */
export function dedupeInputsForDisplay(inputs) {
  if (!Array.isArray(inputs)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of inputs) {
    const sig = parseShortcutString(raw)
      .map((st) => st.map(formatKeyDisplayLabel).join('+'))
      .join(' ');
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push(raw);
  }
  return out;
}

export function createKeycap(token, size = 'md') {
  const modClass = getKeyModifierClass(token);
  const label = formatKeyDisplayLabel(token);
  const kbd = el('kbd', {
    class: ['keycap', `keycap-${size}`, modClass].filter(Boolean).join(' '),
    title: token
  });
  if (token === 'Win' || token === 'Windowsキー') {
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 16 16');
    icon.setAttribute('class', 'win-glyph');
    icon.setAttribute('aria-hidden', 'true');
    const rects = [
      [1, 1, 6, 6],
      [9, 1, 6, 6],
      [1, 9, 6, 6],
      [9, 9, 6, 6]
    ];
    for (const [x, y, w, h] of rects) {
      const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      r.setAttribute('x', String(x));
      r.setAttribute('y', String(y));
      r.setAttribute('width', String(w));
      r.setAttribute('height', String(h));
      r.setAttribute('rx', '1');
      r.setAttribute('fill', 'currentColor');
      icon.appendChild(r);
    }
    kbd.appendChild(icon);
    kbd.appendChild(el('span', { text: 'Win' }));
  } else {
    kbd.textContent = label;
  }
  return kbd;
}

export function createShortcutCombo(raw, size = 'md') {
  const strokes = parseShortcutString(raw);
  const wrap = el('span', { class: `shortcut-combo shortcut-combo-${size}` });
  strokes.forEach((stroke, sIdx) => {
    if (sIdx > 0) {
      wrap.appendChild(el('span', { class: 'shortcut-then', text: '→', 'aria-label': '続けて' }));
    }
    stroke.forEach((token, tIdx) => {
      if (tIdx > 0) {
        wrap.appendChild(el('span', { class: 'shortcut-plus', text: '+' }));
      }
      wrap.appendChild(createKeycap(token, size));
    });
  });
  return wrap;
}

/**
 * 手順テキスト内の「›」区切り（メニュー階層）を読みやすいパンくずチップ付きで安全描画する。
 */
export function renderStepText(text) {
  const container = el('span', { class: 'step-rich-text' });
  if (!text.includes('›')) {
    container.textContent = text;
    return container;
  }
  // 文中のメニューパス（› を含む連続部分）を視覚化
  const segments = text.split('›');
  segments.forEach((seg, idx) => {
    const trimmed = seg.trim();
    if (idx === 0) {
      // 最初の要素に句読点や助詞がある場合も安全にテキスト描画
      container.appendChild(el('span', { class: 'menu-crumb', text: trimmed }));
    } else {
      container.appendChild(el('span', { class: 'menu-sep', text: '›', 'aria-hidden': 'true' }));
      container.appendChild(el('span', { class: 'menu-crumb', text: trimmed }));
    }
  });
  return container;
}

export function createSvgIcon(pathD, size = 18, viewBox = '0 0 24 24') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const paths = Array.isArray(pathD) ? pathD : [pathD];
  for (const d of paths) {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  }
  return svg;
}
