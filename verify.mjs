import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const root = process.argv[2] ?? fileURLToPath(new URL('./', import.meta.url));
function load(path) {
  const raw = readFileSync(join(root,path),'utf8');
  assert(!raw.startsWith('\uFEFF'), path + ': unexpected BOM');
  assert(!raw.includes('\uFFFD'), path + ': invalid UTF-8');
  return JSON.parse(raw);
}

// PCGuideのスキーマで実際に使うキーワードを標準ライブラリだけで検査する。
function checkSchema(value,schema,path) {
  const fail = message => assert.fail(path + ': ' + message);
  if (schema.enum && !schema.enum.includes(value)) fail('値が列挙に含まれない: ' + value);
  if (schema.type === 'string') {
    if (typeof value !== 'string') fail('文字列が必要');
    if (value.trim().length < (schema.minLength ?? 0)) fail('文字列が短い');
    if (schema.pattern && !new RegExp(schema.pattern,'u').test(value)) fail('パターンに一致しない: ' + value);
    if (schema.format === 'uri' && new URL(value).protocol !== 'https:') fail('HTTPS URLが必要');
    if (schema.format === 'date' && new Date(value+'T00:00:00Z').toISOString().slice(0,10) !== value) fail('日付が無効');
  }
  if (schema.type === 'integer' && (!Number.isInteger(value) || value < schema.minimum)) fail('整数の範囲が不正');
  if (schema.type === 'array') {
    if (!Array.isArray(value) || value.length < schema.minItems) fail('配列または要素数が不正');
    if (schema.uniqueItems && new Set(value.map(item => JSON.stringify(item))).size !== value.length) fail('配列に重複');
    value.forEach((item,i) => checkSchema(item,schema.items,path+'['+i+']'));
  }
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail('オブジェクトが必要');
    if (Object.keys(value).length < (schema.minProperties ?? 0)) fail('プロパティ数が不足');
    for (const key of schema.required ?? []) if (!Object.hasOwn(value,key)) fail('必須キーなし: '+key);
    for (const [key,item] of Object.entries(value)) {
      const rule = schema.properties?.[key] ?? schema.additionalProperties;
      if (rule === false) fail('未知のキー: '+key);
      if (rule && typeof rule === 'object') checkSchema(item,rule,path+'.'+key);
    }
  }
}
const data = {};
for (const name of ['manifest','taxonomy','entries','sources','discovery']) {
  data[name] = load('data/'+name+'.json');
  checkSchema(data[name],load('schema/'+name+'.schema.json'),name);
}
const {entries,sources,taxonomy,manifest,discovery} = data;
function unique(records,label) {
  const map = new Map();
  for (const r of records) {
    assert(!map.has(r.id),label + ': duplicate ' + r.id);
    map.set(r.id,r);
  }
  return map;
}
const sourceMap = unique(sources,'sources');
const entryMap = unique(entries,'entries');
const categoryMap = unique(taxonomy.categories,'categories');
unique(discovery.collections,'collections');
unique(discovery.comparisons,'comparisons');
assert.equal(manifest.entry_count, entries.length);
assert.equal(manifest.source_count, sources.length);
assert.deepEqual(manifest.files,{
  entries:'entries.json',sources:'sources.json',taxonomy:'taxonomy.json',discovery:'discovery.json'
});
assert(Object.hasOwn(taxonomy.platforms,manifest.primary_platform));
assert(sourceMap.has(taxonomy.legacy_source_id));
const counts = Object.fromEntries(taxonomy.categories.map(category => [category.id,0]));
const requireEntry = (id,from) => assert(entryMap.has(id),from+': entry ID '+id+' missing');
const titles = new Set();
const expectedProducts = new Set();
const actualSources = new Set([taxonomy.legacy_source_id]);
for (const entry of entries) {
  const {id,category_id,environment,verification} = entry;
  assert(categoryMap.has(category_id),id+': unknown category');
  counts[category_id]++;
  const title = entry.title.normalize('NFKC').toLowerCase();
  assert(!titles.has(title),id+': duplicate title');
  titles.add(title);
  for (const platform of environment.os_ids) assert(Object.hasOwn(taxonomy.platforms,platform),id+': unknown OS');
  assert(Object.hasOwn(taxonomy.modes,environment.mode),id+': unknown mode');
  assert(Object.hasOwn(taxonomy.levels,entry.level),id+': unknown level');
  for (const {id:product} of environment.products) expectedProducts.add(product);
  assert(!entry.related_ids.includes(id),id+': self-reference');
  entry.related_ids.forEach(related => requireEntry(related,id));
  for (const source of [...verification.source_ids,...environment.variants.flatMap(v => v.source_ids)]) {
    assert(sourceMap.has(source),id+': missing source '+source);
    actualSources.add(source);
  }
  assert(verification.source_ids.some(source => ['opened','search_excerpt'].includes(sourceMap.get(source).retrieval)),
    id+': no inspectable source');
}
assert.deepEqual([...expectedProducts].sort(),[...taxonomy.products].sort());
assert.deepEqual([...actualSources].sort(),[...sourceMap.keys()].sort());
assert.deepEqual(counts,manifest.by_category);
for (const collection of discovery.collections) collection.entry_ids.forEach(id => requireEntry(id,collection.id));
for (const comparison of discovery.comparisons) comparison.cases.forEach(item => requireEntry(item.entry_id,comparison.id));

// Antigravity向けに検索対象フィールドを使った代表クエリーを確認する。
const norm = s => s.normalize('NFKC').toLowerCase().replace(/[−–]/g,'-').replace(/\s*\+\s*/g,'+');
const index = new Map(entries.map(entry => [entry.id,norm([
  entry.title,entry.description,...entry.steps,...entry.examples,...entry.cautions,
  ...entry.keywords,...entry.inputs,...entry.goals,
  ...entry.environment.products.map(p => p.label),...entry.environment.variants.flatMap(v => [v.when,v.action])
].join('\n'))]));
const examples = [
  ['Ctrl + Shift + T','web-reopen'],['Alt+Tab','window-switch'],['ごみ箱','file-delete'],['タブ復元','web-reopen'],
  ['あ,A','ime-toggle'],['半角英数','ime-script'],['カタカナ','ime-script'],['画面録画','snip-video'],
  ['ウィンドウ枠の固定','excel-freeze'],['ＸＬＯＯＫＵＰ','excel-xlookup'],['F5','excel-goto'],
  ['スライドマスター','ppt-master'],['予約送信','outlook-schedule'],['正規表現','pt-rename'],
  ['チェックサム','ps-hash'],['git diff','git-diff'],['画面の文字','pt-text'],
  ['Frame Selected','bl-frame'],['Flythrough','unity-fly'],['リマックス','obs-remux'],
  ['画面整理','desktop-new'],['版','outlook-rules'],['Word','word-nav'],['ブラウザとのキー競合','excel-web-shortcut']
];
for (const [q,id] of examples) {
  const needle = norm(q);
  const haystack = index.get(id);
  assert(haystack.includes(needle) || needle.split(',').every(part => haystack.includes(part)),
    q+' did not match '+id);
}
const byRetrieval = sources.reduce((counts,source) => {
  counts[source.retrieval] = (counts[source.retrieval] ?? 0) + 1;
  return counts;
},{});
console.log(JSON.stringify({
  result:'PASS', entries:entries.length, categories:categoryMap.size, sources:sources.length,
  source_retrieval:byRetrieval, levels:Object.fromEntries([1,2,3].map(n => [n,entries.filter(e => e.level===n).length])),
  related_links:entries.reduce((n,e) => n + e.related_ids.length,0), entries_with_inputs:entries.filter(e => e.inputs.length).length,
  discovery_collections:discovery.collections.length, comparisons:discovery.comparisons.length, search_checks:examples.length
},null,2));

