// data/manifest.json 起点のデータ読み込み・正規化検索・逆リンク・絞り込みエンジン
import { buildKeyboardIndex } from './keyboardData.js';

/**
 * README.md / verify.mjs 準拠のテキスト正規化
 * NFKC正規化 + 小文字化 + 長音/ダッシュ統一 + '+'前後の空白除去
 */
export function normalizeText(str) {
  if (!str) return '';
  return String(str)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[−–—―]/g, '-')
    .replace(/\s*\+\s*/g, '+')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * manifest.json の URL を起点に、files の各JSONを動的読み込みする。
 */
export async function loadDatabase(manifestUrl = './data/manifest.json', fetchImpl = fetch) {
  const resolvedManifestUrl = new URL(manifestUrl, typeof window !== 'undefined' ? window.location.href : 'http://localhost/');
  const manifestRes = await fetchImpl(resolvedManifestUrl.href, { cache: 'no-cache' });
  if (!manifestRes.ok) {
    throw new Error(`manifest.json の読み込みに失敗しました (HTTP ${manifestRes.status})`);
  }
  const manifest = await manifestRes.json();
  const files = manifest.files || {};

  const loadRelative = async (rel) => {
    const targetUrl = new URL(rel, resolvedManifestUrl);
    const res = await fetchImpl(targetUrl.href, { cache: 'no-cache' });
    if (!res.ok) {
      throw new Error(`${rel} の読み込みに失敗しました (HTTP ${res.status})`);
    }
    return res.json();
  };

  const [entries, sources, taxonomy, discovery] = await Promise.all([
    loadRelative(files.entries),
    loadRelative(files.sources),
    loadRelative(files.taxonomy),
    loadRelative(files.discovery)
  ]);

  return createDatabaseModel({ manifest, entries, sources, taxonomy, discovery });
}

/**
 * 読み込んだ生JSON群から高速参照・検索・逆リンク・キーボード索引を構築する（純粋関数・テスト可能）
 */
export function createDatabaseModel({ manifest, entries, sources, taxonomy, discovery }) {
  const entryMap = new Map();
  const sourceMap = new Map();
  const categoryMap = new Map();
  const reverseRelatedMap = new Map(); // id -> [referencingEntryId]
  const productLabelMap = new Map(); // productId -> label
  const goalSet = new Set();
  const searchRecords = [];

  for (const s of sources) sourceMap.set(s.id, s);
  for (const c of taxonomy.categories) categoryMap.set(c.id, c);

  entries.forEach((entry, idx) => {
    entryMap.set(entry.id, entry);
    reverseRelatedMap.set(entry.id, []);

    for (const p of entry.environment?.products || []) {
      if (!productLabelMap.has(p.id)) productLabelMap.set(p.id, p.label);
    }
    for (const g of entry.goals || []) goalSet.add(g);

    const titleNorm = normalizeText(entry.title);
    const inputsNorm = (entry.inputs || []).map(normalizeText);
    const keywordsNorm = (entry.keywords || []).map(normalizeText);
    const goalsNorm = (entry.goals || []).map(normalizeText);
    const descNorm = normalizeText(entry.description);
    const stepsNorm = (entry.steps || []).map(normalizeText);
    const examplesNorm = (entry.examples || []).map(normalizeText);
    const cautionsNorm = (entry.cautions || []).map(normalizeText);
    const productsNorm = (entry.environment?.products || []).map((p) => normalizeText(`${p.label} ${p.id}`));
    const variantsNorm = (entry.environment?.variants || []).map((v) => normalizeText(`${v.when} ${v.action}`));
    const categoryLabelNorm = normalizeText(categoryMap.get(entry.category_id)?.label || '');

    const fullText = [
      titleNorm,
      ...inputsNorm,
      ...keywordsNorm,
      ...goalsNorm,
      descNorm,
      ...stepsNorm,
      ...examplesNorm,
      ...cautionsNorm,
      ...productsNorm,
      ...variantsNorm,
      categoryLabelNorm
    ].join('\n');

    searchRecords.push({
      index: idx,
      entry,
      titleNorm,
      inputsNorm,
      keywordsNorm,
      goalsNorm,
      descNorm,
      stepsNorm,
      examplesNorm,
      cautionsNorm,
      productsNorm,
      variantsNorm,
      categoryLabelNorm,
      fullText
    });
  });

  // 逆リンク（被参照）構築
  for (const entry of entries) {
    for (const relId of entry.related_ids || []) {
      if (reverseRelatedMap.has(relId)) {
        reverseRelatedMap.get(relId).push(entry.id);
      }
    }
  }

  // カテゴリ別エントリ一覧
  const entriesByCategory = new Map();
  for (const cat of taxonomy.categories) entriesByCategory.set(cat.id, []);
  for (const entry of entries) {
    if (!entriesByCategory.has(entry.category_id)) entriesByCategory.set(entry.category_id, []);
    entriesByCategory.get(entry.category_id).push(entry);
  }

  // コレクション逆引き（この項目が属するコレクション）
  const collectionsByEntry = new Map();
  for (const col of discovery.collections || []) {
    for (const eid of col.entry_ids || []) {
      if (!collectionsByEntry.has(eid)) collectionsByEntry.set(eid, []);
      collectionsByEntry.get(eid).push(col);
    }
  }

  // 比較データ逆引き
  const comparisonsByEntry = new Map();
  for (const cmp of discovery.comparisons || []) {
    for (const c of cmp.cases || []) {
      if (!comparisonsByEntry.has(c.entry_id)) comparisonsByEntry.set(c.entry_id, []);
      comparisonsByEntry.get(c.entry_id).push(cmp);
    }
  }

  const keyboardIndex = buildKeyboardIndex(entries);

  const products = [...productLabelMap.entries()]
    .map(([id, label]) => ({
      id,
      label,
      count: entries.filter((e) => e.environment.products.some((p) => p.id === id)).length
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ja'));

  const goals = [...goalSet].map((label) => ({
    label,
    count: entries.filter((e) => (e.goals || []).includes(label)).length
  })).sort((a, b) => b.count - a.count);

  return {
    manifest,
    entries,
    sources,
    taxonomy,
    discovery,
    entryMap,
    sourceMap,
    categoryMap,
    entriesByCategory,
    reverseRelatedMap,
    collectionsByEntry,
    comparisonsByEntry,
    keyboardIndex,
    products,
    goals,
    searchRecords
  };
}

/**
 * 逆引き・複合フィルタ検索
 * クエリは空白またはカンマでAND分割（「あ,A」や「excel 検索」にも対応）
 */
export function searchEntries(db, rawQuery = '', filters = {}, storeState = null) {
  const normQuery = normalizeText(rawQuery);
  const terms = normQuery
    ? normQuery.split(/[\s,、]+/).filter(Boolean)
    : [];

  const results = [];

  for (const rec of db.searchRecords) {
    const e = rec.entry;

    // 絞り込みフィルタ適用
    if (filters.category && e.category_id !== filters.category) continue;
    if (filters.level && String(e.level) !== String(filters.level)) continue;
    if (filters.os && !(e.environment.os_ids || []).includes(filters.os)) continue;
    if (filters.mode && e.environment.mode !== filters.mode) continue;
    if (filters.product && !e.environment.products.some((p) => p.id === filters.product)) continue;
    if (filters.goal && !(e.goals || []).includes(filters.goal)) continue;
    if (filters.hasShortcutOnly && (!e.inputs || e.inputs.length === 0)) continue;

    if (filters.status && storeState) {
      const st = storeState.items?.[e.id]?.status || 'unseen';
      const fav = Boolean(storeState.items?.[e.id]?.favorite);
      if (filters.status === 'favorite' && !fav) continue;
      if (filters.status !== 'favorite' && st !== filters.status) continue;
    }

    if (terms.length === 0) {
      results.push({ entry: e, score: 1, matchReason: '' });
      continue;
    }

    // まず全体一致（フルクエリ単体または全トークンAND一致）を判定
    const fullPhraseHit = rec.fullText.includes(normQuery);
    const allTermsHit = terms.every((t) => rec.fullText.includes(t));
    if (!fullPhraseHit && !allTermsHit) continue;

    // 重み付きスコアリング
    let score = 0;
    let reason = '';

    // 入力キー完全一致・部分一致を最優先
    if (rec.inputsNorm.some((inp) => inp === normQuery)) {
      score += 140;
      reason = '操作キー一致';
    } else if (rec.inputsNorm.some((inp) => inp.includes(normQuery))) {
      score += 95;
      reason = '操作キー一致';
    }

    if (rec.titleNorm === normQuery) {
      score += 130;
      reason = reason || 'タイトル完全一致';
    } else if (rec.titleNorm.includes(normQuery)) {
      score += 85;
      reason = reason || 'タイトル一致';
    }

    if (rec.keywordsNorm.some((kw) => kw === normQuery)) {
      score += 90;
      reason = reason || 'キーワード一致';
    } else if (rec.keywordsNorm.some((kw) => kw.includes(normQuery))) {
      score += 60;
      reason = reason || 'キーワード一致';
    }

    for (const term of terms) {
      if (rec.inputsNorm.some((inp) => inp === term)) score += 60;
      else if (rec.inputsNorm.some((inp) => inp.includes(term))) score += 35;

      if (rec.titleNorm.includes(term)) {
        score += 40;
        reason = reason || 'タイトル一致';
      }
      if (rec.keywordsNorm.some((kw) => kw.includes(term))) {
        score += 32;
        reason = reason || 'キーワード一致';
      }
      if (rec.goalsNorm.some((g) => g.includes(term))) {
        score += 24;
        reason = reason || '目的に一致';
      }
      if (rec.productsNorm.some((p) => p.includes(term))) {
        score += 22;
        reason = reason || '対象アプリ一致';
      }
      if (rec.descNorm.includes(term)) {
        score += 18;
        reason = reason || '説明文に一致';
      }
      if (rec.examplesNorm.some((ex) => ex.includes(term))) {
        score += 16;
        reason = reason || '活用例に一致';
      }
      if (rec.stepsNorm.some((st) => st.includes(term))) {
        score += 14;
        reason = reason || '手順に一致';
      }
      if (rec.variantsNorm.some((v) => v.includes(term))) {
        score += 14;
        reason = reason || '環境分岐に一致';
      }
      if (rec.cautionsNorm.some((c) => c.includes(term))) {
        score += 10;
        reason = reason || '注意点に一致';
      }
      if (rec.categoryLabelNorm.includes(term)) {
        score += 12;
        reason = reason || '分野一致';
      }
    }

    // 基本レベルにわずかな優先補正（同点時の見やすさ）
    score += (4 - e.level) * 0.5;
    results.push({ entry: e, score, matchReason: reason || '本文一致' });
  }

  if (terms.length > 0) {
    results.sort((a, b) => b.score - a.score || a.entry.level - b.entry.level);
  }
  return results;
}
